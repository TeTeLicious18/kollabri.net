using System.Data.Common;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Kollabri.Api.Data;
using Kollabri.Api.Models;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Npgsql;

namespace Kollabri.Api;

internal static class CreatorSocial
{
    private const string Route = "/creators/me/connections";
    private const string HttpClientName = "CreatorSocial";
    internal static readonly TimeSpan Retention = TimeSpan.FromDays(21);
    private static readonly TimeSpan AttemptLifetime = TimeSpan.FromMinutes(10);

    public static void AddCreatorSocial(this IServiceCollection services, IConfiguration config, IWebHostEnvironment environment)
    {
        var settings = new SocialSettings(config, environment);
        services.AddSingleton(settings);
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<SocialAttempts>();
        services.AddSingleton(_ => new SocialGrantStore(settings));
        services.AddHttpClient(HttpClientName, http =>
        {
            http.Timeout = TimeSpan.FromSeconds(15);
            http.MaxResponseContentBufferSize = 1024 * 1024;
        }).ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { AllowAutoRedirect = false })
            .RemoveAllLoggers();
        services.AddTransient(sp => new SocialProviders(sp.GetRequiredService<IHttpClientFactory>().CreateClient(HttpClientName),
            sp.GetRequiredService<TimeProvider>()));
        services.AddHostedService<SocialRetention>();
    }

    public static void MapCreatorSocial(this WebApplication app)
    {
        var group = app.MapGroup(Route).RequireAuthorization("MarketplaceMember")
            .AddEndpointFilter((context, next) =>
            {
                var response = context.HttpContext.Response;
                response.Headers.CacheControl = "no-store";
                response.Headers["Referrer-Policy"] = "no-referrer";
                return context.HttpContext.User.IsInRole("creator") ? next(context)
                    : ValueTask.FromResult<object?>(Error(403, "Connections are private to creator accounts."));
            });
        group.MapGet("", List);
        group.MapPost("/{platform}/connect", Connect);
        group.MapGet("/{platform}/callback", Callback);
        group.MapPost("/{platform}/sync", Sync);
        group.MapDelete("/{platform}", Disconnect);
    }

    private static async Task<IResult> List(HttpContext http, KollabriDbContext db, SocialSettings settings,
        SocialGrantStore store, TimeProvider clock, ILogger<SocialGrantStore> log, CancellationToken ct)
    {
        if (await CreatorId(http, db, ct) is not Guid id) return MissingCreator();
        var cutoff = clock.GetUtcNow() - Retention;
        var rows = await db.CreatorSocialConnections.AsNoTracking().Where(x => x.CreatorId == id && x.VerifiedAt > cutoff)
            .ToDictionaryAsync(x => x.Platform, ct);
        var items = SocialProviders.Platforms.Select(platform =>
        {
            rows.TryGetValue(platform, out var row);
            var available = settings.OnOrigin(http) && settings.Clients.ContainsKey(platform);
            var grant = row is not null && available ? store.Read(row, log) : null;
            return View(platform, !available ? "unavailable" : row is null ? "disconnected" :
                grant is null ? "reconnect" : "connected", grant, row is not null);
        });
        return Results.Ok(new { items });
    }

    private static async Task<IResult> Connect(string platform, HttpContext http, KollabriDbContext db,
        SocialSettings settings, SocialAttempts attempts, CancellationToken ct)
    {
        if (!SocialProviders.Platforms.Contains(platform)) return UnknownPlatform();
        if (!settings.OnOrigin(http) || !settings.Clients.TryGetValue(platform, out var client)) return Unavailable();
        if (!settings.SameOriginWrite(http)) return WrongOrigin();
        if (await CreatorId(http, db, ct) is not Guid id) return MissingCreator();
        var row = await Find(db, id, platform, ct);
        var state = OpaqueValue();
        var verifier = OpaqueValue();
        if (!attempts.Create(state, new(id, platform, verifier, row?.Version), AttemptLifetime))
            return Error(503, "There are too many connection attempts. Try again shortly.");
        http.Response.Cookies.Append(CookieName(platform), state, FlowCookie(AttemptLifetime));
        var authorizationUrl = SocialProviders.Authorize(platform, client, settings.Callback(platform), state, verifier);
        return Results.Ok(new { authorizationUrl });
    }

    private static async Task<IResult> Callback(string platform, HttpContext http, KollabriDbContext db,
        SocialSettings settings, SocialAttempts attempts, SocialProviders providers, SocialGrantStore store,
        TimeProvider clock, ILogger<SocialGrantStore> log, CancellationToken ct)
    {
        if (!SocialProviders.Platforms.Contains(platform)) return UnknownPlatform();
        if (!settings.OnOrigin(http) || !settings.Clients.TryGetValue(platform, out var client)) return Unavailable();
        if (await CreatorId(http, db, ct) is not Guid id) return MissingCreator();
        var query = http.Request.Query;
        var state = query["state"];
        if (state.Count != 1 || state[0] is not { Length: 43 } value ||
            !http.Request.Cookies.TryGetValue(CookieName(platform), out var cookie) || !SameState(value, cookie) ||
            attempts.Consume(value, id, platform) is not { } attempt)
            return ReturnToProfile(platform, "expired");

        http.Response.Cookies.Delete(CookieName(platform), FlowCookie());
        if (query.ContainsKey("error")) return ReturnToProfile(platform, "denied");
        var codes = query["code"];
        if (codes.Count != 1 || codes[0] is not { Length: > 0 and <= 2048 } code)
            return ReturnToProfile(platform, "failed");
        var row = await Find(db, id, platform, ct);
        if (row?.Version != attempt.Version) return ReturnToProfile(platform, "expired");
        try
        {
            var tokens = await providers.Exchange(platform, client, settings.Callback(platform), code, attempt.Verifier, ct);
            var account = await providers.ReadAccount(platform, tokens, ct);
            var now = clock.GetUtcNow();
            var grant = new SocialGrant(tokens, account, now);
            if (row is null)
            {
                row = new() { CreatorId = id, Platform = platform, ProtectedGrant = store.Protect(id, platform, grant) };
                db.CreatorSocialConnections.Add(row);
            }
            else store.Replace(row, grant);
            row.VerifiedAt = now;
            await db.SaveChangesAsync(ct);
            return ReturnToProfile(platform, "connected");
        }
        catch (SocialProviderException error)
        {
            log.LogWarning("Creator OAuth failed for {Platform}: {Reason}", platform, error.Message);
            return ReturnToProfile(platform, "failed");
        }
        catch (DbUpdateConcurrencyException) { return ReturnToProfile(platform, "expired"); }
        catch (DbUpdateException error) when (error.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return ReturnToProfile(platform, "expired");
        }
    }

    private static async Task<IResult> Sync(string platform, HttpContext http, KollabriDbContext db,
        SocialSettings settings, SocialProviders providers, SocialGrantStore store, TimeProvider clock,
        ILogger<SocialGrantStore> log, CancellationToken ct)
    {
        if (!SocialProviders.Platforms.Contains(platform)) return UnknownPlatform();
        if (!settings.OnOrigin(http) || !settings.Clients.TryGetValue(platform, out var client)) return Unavailable();
        if (!settings.SameOriginWrite(http)) return WrongOrigin();
        if (await CreatorId(http, db, ct) is not Guid id) return MissingCreator();
        var row = await Find(db, id, platform, ct);
        var now = clock.GetUtcNow();
        if (row is null || row.VerifiedAt <= now - Retention || store.Read(row, log) is not { } grant)
            return Error(409, "Connect your account again before importing statistics.");
        if (grant.ImportedAt > now.AddMinutes(-1)) return Error(429, "Wait a minute before refreshing these statistics.");
        try
        {
            var tokens = grant.Tokens;
            if (tokens.ExpiresAt <= now.Add(platform == "instagram" ? TimeSpan.FromDays(7) : TimeSpan.FromMinutes(1)))
            {
                // A second refresh must not rotate the same provider token before the new grant is saved.
                await using var transaction = await db.Database.BeginTransactionAsync(ct);
                var lockedVersion = await db.Database.SqlQuery<Guid>($"""
                    SELECT "Version" AS "Value" FROM "CreatorSocialConnections"
                    WHERE "CreatorId" = {id} AND "Platform" = {platform}
                    FOR UPDATE SKIP LOCKED
                    """).SingleOrDefaultAsync(ct);
                if (lockedVersion != row.Version) return Changed();
                tokens = await providers.Refresh(platform, client, tokens, ct);
                store.Replace(row, grant with { Tokens = tokens });
                await db.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            var account = await providers.ReadAccount(platform, tokens, ct);
            if (account.Id != grant.Account.Id)
                throw new SocialProviderException("The platform returned a different account. Connect again.", reconnect: true);
            var imported = new SocialGrant(tokens, account, clock.GetUtcNow());
            store.Replace(row, imported);
            row.VerifiedAt = imported.ImportedAt;
            await db.SaveChangesAsync(ct);
            return Results.Ok(View(platform, "connected", imported, true));
        }
        catch (SocialProviderException error)
        {
            log.LogWarning("Creator OAuth sync failed for {Platform}: {Reason}", platform, error.Message);
            if (!error.Reconnect) return Error(502, error.Message);
            db.CreatorSocialConnections.Remove(row);
            try { await db.SaveChangesAsync(ct); }
            catch (DbUpdateConcurrencyException) { return Changed(); }
            return Error(409, error.Message);
        }
        catch (DbUpdateConcurrencyException) { return Changed(); }
    }

    private static async Task<IResult> Disconnect(string platform, HttpContext http, KollabriDbContext db,
        SocialSettings settings, SocialProviders providers, SocialGrantStore store, ILogger<SocialGrantStore> log, CancellationToken ct)
    {
        if (!SocialProviders.Platforms.Contains(platform)) return UnknownPlatform();
        if (!settings.SameOriginWrite(http)) return WrongOrigin();
        if (await CreatorId(http, db, ct) is not Guid id) return MissingCreator();
        var row = await Find(db, id, platform, ct);
        if (row is null) return Results.NoContent();
        var grant = store.Read(row, log);
        db.CreatorSocialConnections.Remove(row);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { return Changed(); }
        if (platform == "instagram") return Results.NoContent();
        if (grant is null || !settings.Clients.TryGetValue(platform, out var client))
            return Error(502, "Disconnected from Kollabri. Remove Kollabri in your platform settings to revoke access there.");
        try { await providers.Revoke(platform, client, grant.Tokens, ct); }
        catch (SocialProviderException error) when (error.Reconnect)
        {
            log.LogInformation("The disconnected {Platform} grant was no longer valid.", platform);
        }
        catch (SocialProviderException error)
        {
            log.LogWarning("Could not revoke the disconnected {Platform} grant: {Reason}", platform, error.Message);
            return Error(502, "Disconnected from Kollabri. Remove Kollabri in your platform settings to revoke access there.");
        }
        return Results.NoContent();
    }

    private static async Task<Guid?> CreatorId(HttpContext http, KollabriDbContext db, CancellationToken ct)
    {
        if (!Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)) return null;
        return await db.Creators.Where(x => x.UserId == userId).Select(x => (Guid?)x.Id).SingleOrDefaultAsync(ct);
    }

    private static Task<CreatorSocialConnection?> Find(KollabriDbContext db, Guid id, string platform, CancellationToken ct) =>
        db.CreatorSocialConnections.SingleOrDefaultAsync(x => x.CreatorId == id && x.Platform == platform, ct);

    private static SocialView View(string platform, string status, SocialGrant? grant, bool hasConnection) =>
        new(platform, status, grant?.Account.ProfileUrl, grant?.ImportedAt, grant?.Account.Metrics, hasConnection);

    private static IResult ReturnToProfile(string platform, string status) =>
        Results.Redirect($"/creators?platform={platform}&connection={status}#platforms");

    private static IResult MissingCreator() => Error(404, "No creator profile found for this account.");
    private static IResult UnknownPlatform() => Error(404, "Platform not supported.");
    private static IResult Unavailable() => Error(503, "Connection unavailable. Use the main Kollabri site and try again later.");
    private static IResult WrongOrigin() => Error(403, "Connection changes must be made from the main Kollabri site.");
    private static IResult Changed() => Error(409, "The connection changed. Reload your profile and try again.");
    private static IResult Error(int status, string error) => Results.Json(new { error }, statusCode: status);

    private static string OpaqueValue() => WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(32));
    private static bool SameState(string value, string cookie) => cookie.Length == value.Length &&
        CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(value), Encoding.UTF8.GetBytes(cookie));
    private static string CookieName(string platform) => "__Host-kollabri-social-" + platform;
    private static CookieOptions FlowCookie(TimeSpan? age = null) => new()
    {
        Secure = true, HttpOnly = true, SameSite = SameSiteMode.Lax, Path = "/", MaxAge = age, IsEssential = true
    };
}

internal sealed record SocialView(string Platform, string Status, string? ProfileUrl, DateTimeOffset? ImportedAt,
    SocialMetrics? Metrics, bool HasConnection);
internal sealed record SocialGrant(SocialTokens Tokens, SocialAccount Account, DateTimeOffset ImportedAt);
internal sealed record SocialAttempt(Guid CreatorId, string Platform, string Verifier, Guid? Version);

internal sealed class SocialAttempts : IDisposable
{
    private readonly MemoryCache cache = new(new MemoryCacheOptions { SizeLimit = 4096 });
    private readonly object gate = new();

    public bool Create(string state, SocialAttempt attempt, TimeSpan lifetime)
    {
        cache.Set(state, attempt, new MemoryCacheEntryOptions { AbsoluteExpirationRelativeToNow = lifetime, Size = 1 });
        return cache.TryGetValue(state, out _);
    }

    public SocialAttempt? Consume(string state, Guid creatorId, string platform)
    {
        lock (gate)
        {
            if (!cache.TryGetValue<SocialAttempt>(state, out var attempt) || attempt is null ||
                attempt.CreatorId != creatorId || attempt.Platform != platform) return null;
            cache.Remove(state);
            return attempt;
        }
    }

    public void Dispose() => cache.Dispose();
}

internal sealed class SocialSettings
{
    public Uri? Origin { get; }
    public string? KeyDirectory { get; }
    public IReadOnlyDictionary<string, SocialClient> Clients { get; }

    public SocialSettings(IConfiguration config, IWebHostEnvironment environment)
    {
        var section = config.GetSection("Social");
        if (Uri.TryCreate(section["PublicOrigin"], UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps &&
            uri.AbsolutePath == "/" && uri.UserInfo.Length == 0 && uri.Query.Length == 0 && uri.Fragment.Length == 0)
            Origin = uri;
        var directory = section["KeyDirectory"];
        if (directory is not null && Path.IsPathFullyQualified(directory) && Directory.Exists(directory) &&
            (OperatingSystem.IsWindows() || environment.IsDevelopment()))
            KeyDirectory = directory;
        var clients = new Dictionary<string, SocialClient>(StringComparer.Ordinal);
        foreach (var platform in SocialProviders.Platforms)
        {
            var id = section[$"{platform}:{(platform == "tiktok" ? "ClientKey" : "ClientId")}"]?.Trim();
            var secret = section[$"{platform}:ClientSecret"]?.Trim();
            if (Origin is not null && KeyDirectory is not null &&
                !string.IsNullOrWhiteSpace(id) && !string.IsNullOrWhiteSpace(secret)) clients.Add(platform, new(id, secret));
        }
        Clients = clients;
    }

    public bool OnOrigin(HttpContext http) => Origin is not null && http.Request.IsHttps &&
        string.Equals(http.Request.Host.Value, Origin.Authority, StringComparison.OrdinalIgnoreCase);
    public bool SameOriginWrite(HttpContext http) => OnOrigin(http) &&
        string.Equals(http.Request.Headers.Origin, Origin!.GetLeftPart(UriPartial.Authority), StringComparison.OrdinalIgnoreCase);
    public string Callback(string platform) => $"{Origin!.GetLeftPart(UriPartial.Authority)}/api/creators/me/connections/{platform}/callback";
}

internal sealed class SocialGrantStore
{
    private readonly IDataProtectionProvider protection;

    public SocialGrantStore(SocialSettings settings)
    {
        protection = settings.KeyDirectory is { } directory
            ? DataProtectionProvider.Create(new DirectoryInfo(directory), options =>
            {
                options.SetApplicationName("Kollabri.Social");
                if (OperatingSystem.IsWindows()) options.ProtectKeysWithDpapi(protectToLocalMachine: true);
            })
            : new EphemeralDataProtectionProvider();
    }

    public SocialGrant? Read(CreatorSocialConnection row, ILogger log)
    {
        try
        {
            return JsonSerializer.Deserialize<SocialGrant>(Protector(row.CreatorId, row.Platform).Unprotect(row.ProtectedGrant));
        }
        catch (CryptographicException)
        {
            log.LogWarning("Could not decrypt a {Platform} OAuth grant. Reconnection is required.", row.Platform);
            return null;
        }
        catch (JsonException)
        {
            log.LogWarning("Could not read a {Platform} OAuth grant. Reconnection is required.", row.Platform);
            return null;
        }
    }

    public string Protect(Guid creatorId, string platform, SocialGrant grant) =>
        Protector(creatorId, platform).Protect(JsonSerializer.Serialize(grant));

    public void Replace(CreatorSocialConnection row, SocialGrant grant)
    {
        row.ProtectedGrant = Protect(row.CreatorId, row.Platform, grant);
        row.Version = Guid.NewGuid();
    }

    private IDataProtector Protector(Guid id, string platform) =>
        protection.CreateProtector("CreatorSocialGrant.v1", id.ToString("N"), platform);
}

internal sealed class SocialRetention(IServiceScopeFactory scopes, TimeProvider clock, ILogger<SocialRetention> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(6));
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<KollabriDbContext>();
                var cutoff = clock.GetUtcNow() - CreatorSocial.Retention;
                await db.CreatorSocialConnections.Where(x => x.VerifiedAt <= cutoff).ExecuteDeleteAsync(stoppingToken);
            }
            catch (DbException error)
            {
                log.LogWarning("OAuth retention cleanup did not complete ({ErrorType}).", error.GetType().Name);
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
