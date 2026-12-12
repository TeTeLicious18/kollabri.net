using System.Security.Claims;
using System.Text.Json;
using Azure.Identity;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;
using Kollabri.Api;
using Kollabri.Api.Data;
using Kollabri.Api.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("KollabriDb")
    ?? throw new InvalidOperationException(
        "Missing ConnectionStrings:KollabriDb. Set it via the ConnectionStrings__KollabriDb environment " +
        "variable on the IIS application pool; never commit it to source control.");

builder.Services.AddDbContext<KollabriDbContext>(options => options.UseNpgsql(connectionString));

builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "kollabri.auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        options.ExpireTimeSpan = TimeSpan.FromDays(14);
        options.SlidingExpiration = true;
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
    });
builder.Services.AddAuthorization(options =>
    options.AddPolicy("MarketplaceMember", policy => policy.RequireRole("brand", "creator")));

builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();

const string PhotosContainerName = "profile-photos";

var blobServiceUri = builder.Configuration["BlobStorage:ServiceUri"];
if (!string.IsNullOrWhiteSpace(blobServiceUri))
{
    // Managed identity only — the storage account disallows account-key access entirely,
    // so there is no connection string/secret to protect here.
    builder.Services.AddSingleton(new BlobServiceClient(new Uri(blobServiceUri), new DefaultAzureCredential()));
}

// Same-origin in production (API is served under /api on the same site as the static frontend).
// This policy only matters when testing the static pages from a local dev server against the live API.
builder.Services.AddCors(options =>
{
    options.AddPolicy("LocalDev", policy => policy
        .WithOrigins("http://localhost:8787", "http://localhost:8799", "http://127.0.0.1:8787", "http://127.0.0.1:8799")
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials());
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<KollabriDbContext>();
    // No migration files yet (no local .NET SDK to scaffold them); EnsureCreated bootstraps the schema
    // directly from the model. Switch to EF Core migrations before the schema needs to evolve in place.
    db.Database.EnsureCreated();
    // EnsureCreated only creates a brand-new database; it won't alter one that already exists.
    // This keeps adding new nullable columns safe to run on every startup.
    db.Database.ExecuteSqlRaw("ALTER TABLE \"Creators\" ADD COLUMN IF NOT EXISTS \"Gender\" text;");
    db.Database.ExecuteSqlRaw("ALTER TABLE \"Creators\" ADD COLUMN IF NOT EXISTS \"FacebookHandle\" text;");
    db.Database.ExecuteSqlRaw("ALTER TABLE \"Creators\" ADD COLUMN IF NOT EXISTS \"AvatarBlobName\" text;");
    db.Database.ExecuteSqlRaw("ALTER TABLE \"Creators\" ADD COLUMN IF NOT EXISTS \"OffersUgc\" boolean NOT NULL DEFAULT false;");
    db.Database.ExecuteSqlRaw("ALTER TABLE \"Creators\" ADD COLUMN IF NOT EXISTS \"PortfolioJson\" jsonb NOT NULL DEFAULT '[]'::jsonb;");
}

app.UseCors("LocalDev");
app.UseAuthentication();
app.UseAuthorization();

app.MapCreatorDemo();
app.MapMarketplace();
app.MapCampaignDashboard();
app.MapGrowthFeatures();

// Paths here are relative to this app's IIS mount point (/api); IIS/ANCM strips
// the "/api" prefix before forwarding, so browsers call "/api/..." but routes below omit it.
var auth = app.MapGroup("/auth");

auth.MapPost("/register", async (RegisterRequest request, KollabriDbContext db, IPasswordHasher<User> hasher, HttpContext http) =>
{
    if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 8)
        return Results.BadRequest(new { error = "Email and a password of at least 8 characters are required." });

    if (request.Role != "brand" && request.Role != "creator")
        return Results.BadRequest(new { error = "Role must be 'brand' or 'creator'." });

    var email = request.Email.Trim().ToLowerInvariant();
    if (await db.Users.AnyAsync(u => u.Email == email))
        return Results.Conflict(new { error = "An account with this email already exists." });

    var displayName = string.IsNullOrWhiteSpace(request.DisplayName)
        ? (request.Role == "brand" ? "Unnamed brand" : "Unnamed creator")
        : request.DisplayName.Trim();

    var user = new User { Email = email, Role = request.Role };
    user.PasswordHash = hasher.HashPassword(user, request.Password);
    db.Users.Add(user);

    if (request.Role == "brand")
        db.Brands.Add(new Brand { User = user, CompanyName = displayName });
    else
        db.Creators.Add(new Creator { User = user, DisplayName = displayName, Gender = NormalizeOrNull(request.Gender) });

    await db.SaveChangesAsync();
    await SignInAsync(http, user);
    return Results.Ok(new { id = user.Id, email = user.Email, role = user.Role });
});

auth.MapPost("/login", async (LoginRequest request, KollabriDbContext db, IPasswordHasher<User> hasher, HttpContext http) =>
{
    var email = (request.Email ?? string.Empty).Trim().ToLowerInvariant();
    var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
    if (user is null)
        return Results.Json(new { error = "Invalid email or password." }, statusCode: StatusCodes.Status401Unauthorized);

    var result = hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password ?? string.Empty);
    if (result == PasswordVerificationResult.Failed)
        return Results.Json(new { error = "Invalid email or password." }, statusCode: StatusCodes.Status401Unauthorized);

    await SignInAsync(http, user);
    return Results.Ok(new { id = user.Id, email = user.Email, role = user.Role });
});

auth.MapPost("/logout", async (HttpContext http) =>
{
    await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    return Results.Ok();
});

auth.MapGet("/me", (HttpContext http) => Results.Ok(new
{
    id = http.User.FindFirstValue(ClaimTypes.NameIdentifier),
    email = http.User.FindFirstValue(ClaimTypes.Email),
    role = http.User.FindFirstValue(ClaimTypes.Role)
})).RequireAuthorization();

app.MapGet("/creators", async (KollabriDbContext db) =>
{
    var list = await db.Creators.AsNoTracking().OrderByDescending(c => c.CreatedAt).ToListAsync();
    var userIds = list.Select(c => c.UserId).ToArray();
    var reviews = (await db.CollaborationReviews.AsNoTracking().Where(r => userIds.Contains(r.TargetUserId)).ToListAsync()).ToLookup(r => r.TargetUserId);
    var completed = await db.MarketplaceNegotiations.AsNoTracking()
        .Where(n => n.CollaborationStatus == "approved" && (userIds.Contains(n.InitiatorId) || userIds.Contains(n.Listing.OwnerId)))
        .Select(n => new { n.InitiatorId, OwnerId = n.Listing.OwnerId }).ToListAsync();

    return Results.Ok(list.Select(c => new
    {
        c.Id,
        c.UserId,
        c.DisplayName,
        c.Bio,
        c.InstagramHandle,
        c.YouTubeHandle,
        c.TikTokHandle,
        c.FacebookHandle,
        c.OffersUgc,
        PortfolioItems = GrowthFeatures.ParsePortfolioJson(c.PortfolioJson),
        c.AgeGroups,
        c.Niches,
        c.PromoteCategories,
        AvatarUrl = c.AvatarBlobName != null ? $"/api/creators/{c.Id}/photo" : null,
        TrustSummary = GrowthFeatures.BuildTrustSummary(
            "creator",
            completed.Count(n => n.InitiatorId == c.UserId || n.OwnerId == c.UserId),
            reviews[c.UserId].ToArray(),
            c.OffersUgc,
            0)
    }));
});

app.MapGet("/creators/{id:guid}", async (Guid id, KollabriDbContext db) =>
{
    var c = await db.Creators.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
    if (c is null)
        return Results.NotFound(new { error = "Creator profile not found." });

    var reviews = await db.CollaborationReviews.AsNoTracking()
        .Where(r => r.TargetUserId == c.UserId).OrderByDescending(r => r.CreatedAt).Take(20).ToArrayAsync();
    var completed = await db.MarketplaceNegotiations.AsNoTracking()
        .CountAsync(n => n.CollaborationStatus == "approved" && (n.InitiatorId == c.UserId || n.Listing.OwnerId == c.UserId));

    return Results.Ok(new
    {
        c.Id,
        c.UserId,
        c.DisplayName,
        c.Bio,
        c.InstagramHandle,
        c.YouTubeHandle,
        c.TikTokHandle,
        c.FacebookHandle,
        c.OffersUgc,
        PortfolioItems = GrowthFeatures.ParsePortfolioJson(c.PortfolioJson),
        c.AgeGroups,
        c.Niches,
        c.PromoteCategories,
        AvatarUrl = c.AvatarBlobName != null ? $"/api/creators/{c.Id}/photo" : null,
        TrustSummary = GrowthFeatures.BuildTrustSummary("creator", completed, reviews, c.OffersUgc, 0)
    });
});

// Public: the API proxies the image bytes from the private storage account (via managed
// identity) instead of ever returning a direct blob URL, since the account only allows
// network access through its VNet private endpoint — a browser on the public internet
// could never reach a storage-account URL, even a validly signed one.
app.MapGet("/creators/{id:guid}/photo", async (Guid id, KollabriDbContext db, BlobServiceClient? blobServiceClient) =>
{
    if (blobServiceClient is null)
        return Results.NotFound();

    var creator = await db.Creators.FirstOrDefaultAsync(c => c.Id == id);
    if (creator?.AvatarBlobName is null)
        return Results.NotFound();

    var blobClient = blobServiceClient.GetBlobContainerClient(PhotosContainerName).GetBlobClient(creator.AvatarBlobName);
    if (!await blobClient.ExistsAsync())
        return Results.NotFound();

    var download = await blobClient.DownloadStreamingAsync();
    return Results.Stream(download.Value.Content, download.Value.Details.ContentType, enableRangeProcessing: true);
});

var creatorsGroup = app.MapGroup("/creators").RequireAuthorization();

creatorsGroup.MapGet("/me", async (KollabriDbContext db, HttpContext http) =>
{
    var userId = CurrentUserId(http);
    http.Response.Headers.CacheControl = "no-store";
    var creator = await db.Creators.AsNoTracking().Include(c => c.ChannelMetrics).FirstOrDefaultAsync(c => c.UserId == userId);
    if (creator is null)
        return Results.NotFound(new { error = "No creator profile found for this account." });

    var reviews = await db.CollaborationReviews.AsNoTracking()
        .Where(r => r.TargetUserId == creator.UserId).OrderByDescending(r => r.CreatedAt).Take(20).ToArrayAsync();
    var completed = await db.MarketplaceNegotiations.AsNoTracking()
        .CountAsync(n => n.CollaborationStatus == "approved" && (n.InitiatorId == creator.UserId || n.Listing.OwnerId == creator.UserId));

    return Results.Ok(new
    {
        creator.Id,
        creator.UserId,
        creator.DisplayName,
        creator.Bio,
        creator.InstagramHandle,
        creator.YouTubeHandle,
        creator.TikTokHandle,
        creator.FacebookHandle,
        creator.OffersUgc,
        PortfolioItems = GrowthFeatures.ParsePortfolioJson(creator.PortfolioJson),
        creator.AgeGroups,
        creator.Niches,
        creator.PromoteCategories,
        creator.Gender,
        channelMetrics = creator.ChannelMetrics.OrderBy(x => x.Platform)
            .Select(x => new { x.Platform, x.Followers, x.Reach30d, x.ReportedOn }),
        AvatarUrl = creator.AvatarBlobName != null ? $"/api/creators/{creator.Id}/photo" : null,
        TrustSummary = GrowthFeatures.BuildTrustSummary("creator", completed, reviews, creator.OffersUgc, 0)
    });
});

creatorsGroup.MapPut("/me", async (UpdateCreatorProfileRequest request, KollabriDbContext db, HttpContext http) =>
{
    var userId = CurrentUserId(http);
    var creator = await db.Creators.Include(c => c.ChannelMetrics).FirstOrDefaultAsync(c => c.UserId == userId);
    if (creator is null)
        return Results.NotFound(new { error = "No creator profile found for this account." });

    var handles = new Dictionary<string, string?>
    {
        ["instagram"] = NormalizeOrNull(request.InstagramHandle),
        ["youtube"] = NormalizeOrNull(request.YouTubeHandle),
        ["tiktok"] = NormalizeOrNull(request.TikTokHandle),
        ["facebook"] = NormalizeOrNull(request.FacebookHandle)
    };
    Dictionary<string, CreatorChannelMetricRequest>? reports = null;
    if (request.ChannelMetrics is { } metrics)
    {
        reports = new(StringComparer.Ordinal);
        foreach (var metric in metrics)
        {
            if (metric?.Platform is not string platform || !handles.TryGetValue(platform, out var handle) || handle is null
                || (metric.Followers is null && metric.Reach30d is null) || metric.Followers is < 0 || metric.Reach30d is < 0
                || !reports.TryAdd(platform, metric))
                return Results.BadRequest(new { error = "Report whole, non-negative audience numbers once per platform with a handle." });
        }
    }

    var today = DateOnly.FromDateTime(DateTime.UtcNow);
    foreach (var existing in creator.ChannelMetrics.ToArray())
    {
        var handleChanged = !string.Equals(creator.HandleFor(existing.Platform), handles[existing.Platform], StringComparison.Ordinal);
        if (reports is null)
        {
            if (handleChanged) creator.ChannelMetrics.Remove(existing);
        }
        else if (!reports.Remove(existing.Platform, out var report))
        {
            creator.ChannelMetrics.Remove(existing);
        }
        else if (handleChanged || existing.Followers != report.Followers || existing.Reach30d != report.Reach30d)
        {
            existing.Followers = report.Followers;
            existing.Reach30d = report.Reach30d;
            existing.ReportedOn = today;
        }
    }
    if (reports is not null)
        foreach (var (platform, report) in reports)
            creator.ChannelMetrics.Add(new CreatorChannelMetric
            {
                CreatorId = creator.Id, Platform = platform, Followers = report.Followers,
                Reach30d = report.Reach30d, ReportedOn = today
            });

    creator.DisplayName = string.IsNullOrWhiteSpace(request.DisplayName) ? creator.DisplayName : request.DisplayName.Trim();
    creator.Bio = NormalizeOrNull(request.Bio);
    creator.InstagramHandle = handles["instagram"];
    creator.YouTubeHandle = handles["youtube"];
    creator.TikTokHandle = handles["tiktok"];
    creator.FacebookHandle = handles["facebook"];
    creator.AgeGroups = request.AgeGroups ?? [];
    creator.Niches = request.Niches ?? [];
    creator.PromoteCategories = request.PromoteCategories ?? [];
    if (request.OffersUgc is bool offersUgc)
        creator.OffersUgc = offersUgc;
    if (request.PortfolioItems is { } portfolio)
    {
        var sanitized = portfolio
            .Where(p => p is not null && !string.IsNullOrWhiteSpace(p.Title) && !string.IsNullOrWhiteSpace(p.Url) && !string.IsNullOrWhiteSpace(p.Format)
                && Creator.SupportedPlatforms.Contains(p.Platform ?? "")
                && Uri.TryCreate(p.Url.Trim(), UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps)
            .Take(6)
            .Select(p => new
            {
                id = string.IsNullOrWhiteSpace(p!.Id) ? Guid.NewGuid().ToString("N")[..10] : p.Id.Trim(),
                title = p.Title!.Trim(),
                platform = p.Platform!.Trim(),
                format = p.Format!.Trim(),
                url = p.Url!.Trim(),
                viewsLabel = NormalizeOrNull(p.ViewsLabel),
                isUgc = p.IsUgc ?? false
            })
            .ToArray();
        creator.PortfolioJson = JsonSerializer.Serialize(sanitized);
    }

    await db.SaveChangesAsync();
    return Results.Ok(new
    {
        status = "saved",
        channelMetrics = creator.ChannelMetrics.OrderBy(x => x.Platform)
            .Select(x => new { x.Platform, x.Followers, x.Reach30d, x.ReportedOn })
    });
});

creatorsGroup.MapPost("/me/photo", async (HttpRequest request, KollabriDbContext db, HttpContext http, BlobServiceClient? blobServiceClient) =>
{
    if (blobServiceClient is null)
        return Results.Json(new { error = "Photo storage is not configured." }, statusCode: StatusCodes.Status503ServiceUnavailable);

    if (!request.HasFormContentType)
        return Results.BadRequest(new { error = "Expected multipart/form-data." });

    var form = await request.ReadFormAsync();
    var file = form.Files.GetFile("photo");
    if (file is null || file.Length == 0)
        return Results.BadRequest(new { error = "No photo file was provided." });

    const long maxBytes = 5 * 1024 * 1024;
    if (file.Length > maxBytes)
        return Results.BadRequest(new { error = "Photo must be 5 MB or smaller." });

    var extensionsByType = new Dictionary<string, string>
    {
        ["image/jpeg"] = "jpg",
        ["image/png"] = "png",
        ["image/webp"] = "webp"
    };
    if (!extensionsByType.TryGetValue(file.ContentType, out var extension))
        return Results.BadRequest(new { error = "Photo must be JPG, PNG, or WEBP." });

    var userId = CurrentUserId(http);
    var creator = await db.Creators.FirstOrDefaultAsync(c => c.UserId == userId);
    if (creator is null)
        return Results.NotFound(new { error = "No creator profile found for this account." });

    var containerClient = blobServiceClient.GetBlobContainerClient(PhotosContainerName);
    await containerClient.CreateIfNotExistsAsync();

    var previousBlobName = creator.AvatarBlobName;
    var newBlobName = $"{userId}/{Guid.NewGuid()}.{extension}";
    var blobClient = containerClient.GetBlobClient(newBlobName);
    await using (var stream = file.OpenReadStream())
    {
        await blobClient.UploadAsync(stream, new BlobHttpHeaders { ContentType = file.ContentType });
    }

    creator.AvatarBlobName = newBlobName;
    await db.SaveChangesAsync();

    if (!string.IsNullOrEmpty(previousBlobName))
    {
        await containerClient.GetBlobClient(previousBlobName).DeleteIfExistsAsync();
    }

    return Results.Ok(new { avatarUrl = $"/api/creators/{creator.Id}/photo" });
});

app.MapGet("/brands", async (KollabriDbContext db) => Results.Ok(await db.Brands
    .OrderByDescending(b => b.CreatedAt)
    .Select(b => new
    {
        b.Id,
        b.CompanyName,
        b.Industry,
        b.Description,
        b.Website,
        b.Location,
        b.TypicalBudget,
        b.TargetTiers,
        b.TargetPlatforms,
        b.PartnerNiches,
        LogoUrl = b.LogoBlobName != null ? $"/api/brands/{b.Id}/photo" : null
    })
    .ToListAsync()));

app.MapGet("/brands/{id:guid}", async (Guid id, KollabriDbContext db) =>
{
    var b = await db.Brands.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
    if (b is null)
        return Results.NotFound(new { error = "Brand profile not found." });

    var reviews = await db.CollaborationReviews.AsNoTracking()
        .Where(r => r.TargetUserId == b.UserId).OrderByDescending(r => r.CreatedAt).Take(20).ToArrayAsync();
    var completed = await db.MarketplaceNegotiations.AsNoTracking()
        .CountAsync(n => n.CollaborationStatus == "approved" && (n.InitiatorId == b.UserId || n.Listing.OwnerId == b.UserId));
    var activeBriefs = await db.MarketplaceListings.AsNoTracking()
        .CountAsync(l => l.OwnerId == b.UserId && l.OwnerRole == "brand" && l.ClosedAt == null);

    return Results.Ok(new
    {
        b.Id,
        b.UserId,
        b.CompanyName,
        b.Industry,
        b.Description,
        b.Website,
        b.Location,
        b.TypicalBudget,
        b.TargetTiers,
        b.TargetPlatforms,
        b.PartnerNiches,
        LogoUrl = b.LogoBlobName != null ? $"/api/brands/{b.Id}/photo" : null,
        TrustSummary = GrowthFeatures.BuildTrustSummary("brand", completed, reviews, false, activeBriefs)
    });
});

app.MapGet("/brands/{id:guid}/photo", async (Guid id, KollabriDbContext db, BlobServiceClient? blobServiceClient) =>
{
    if (blobServiceClient is null)
        return Results.NotFound();

    var brand = await db.Brands.FirstOrDefaultAsync(b => b.Id == id);
    if (brand?.LogoBlobName is null)
        return Results.NotFound();

    var blobClient = blobServiceClient.GetBlobContainerClient(PhotosContainerName).GetBlobClient(brand.LogoBlobName);
    if (!await blobClient.ExistsAsync())
        return Results.NotFound();

    var download = await blobClient.DownloadStreamingAsync();
    return Results.Stream(download.Value.Content, download.Value.Details.ContentType, enableRangeProcessing: true);
});

var brandsGroup = app.MapGroup("/brands").RequireAuthorization();

brandsGroup.MapGet("/me", async (KollabriDbContext db, HttpContext http) =>
{
    var userId = CurrentUserId(http);
    http.Response.Headers.CacheControl = "no-store";
    var brand = await db.Brands.AsNoTracking().FirstOrDefaultAsync(b => b.UserId == userId);
    if (brand is null)
        return Results.NotFound(new { error = "No brand profile found for this account." });

    var reviews = await db.CollaborationReviews.AsNoTracking()
        .Where(r => r.TargetUserId == brand.UserId).OrderByDescending(r => r.CreatedAt).Take(20).ToArrayAsync();
    var completed = await db.MarketplaceNegotiations.AsNoTracking()
        .CountAsync(n => n.CollaborationStatus == "approved" && (n.InitiatorId == brand.UserId || n.Listing.OwnerId == brand.UserId));
    var activeBriefs = await db.MarketplaceListings.AsNoTracking()
        .CountAsync(l => l.OwnerId == brand.UserId && l.OwnerRole == "brand" && l.ClosedAt == null);

    return Results.Ok(new
    {
        brand.Id,
        brand.UserId,
        brand.CompanyName,
        brand.Industry,
        brand.Description,
        brand.Website,
        brand.Location,
        brand.TypicalBudget,
        brand.TargetTiers,
        brand.TargetPlatforms,
        brand.PartnerNiches,
        LogoUrl = brand.LogoBlobName != null ? $"/api/brands/{brand.Id}/photo" : null,
        TrustSummary = GrowthFeatures.BuildTrustSummary("brand", completed, reviews, false, activeBriefs)
    });
});

brandsGroup.MapPut("/me", async (UpdateBrandProfileRequest request, KollabriDbContext db, HttpContext http) =>
{
    var userId = CurrentUserId(http);
    var brand = await db.Brands.FirstOrDefaultAsync(b => b.UserId == userId);
    if (brand is null)
        return Results.NotFound(new { error = "No brand profile found for this account." });

    var website = NormalizeOrNull(request.Website);
    if (website is not null && (!Uri.TryCreate(website, UriKind.Absolute, out var uri) || (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp)))
        return Results.BadRequest(new { error = "Enter a valid website URL starting with https:// or http://." });

    brand.CompanyName = string.IsNullOrWhiteSpace(request.CompanyName) ? brand.CompanyName : request.CompanyName.Trim();
    brand.Industry = NormalizeOrNull(request.Industry);
    brand.Description = NormalizeOrNull(request.Description);
    brand.Website = website;
    brand.Location = NormalizeOrNull(request.Location);
    brand.TypicalBudget = NormalizeOrNull(request.TypicalBudget);
    brand.TargetTiers = request.TargetTiers ?? [];
    brand.TargetPlatforms = (request.TargetPlatforms ?? [])
        .Where(p => Creator.SupportedPlatforms.Contains(p))
        .Distinct()
        .ToList();
    brand.PartnerNiches = request.PartnerNiches ?? [];

    await db.SaveChangesAsync();
    return Results.Ok(new { status = "saved", id = brand.Id });
});

brandsGroup.MapPost("/me/photo", async (HttpRequest request, KollabriDbContext db, HttpContext http, BlobServiceClient? blobServiceClient) =>
{
    if (blobServiceClient is null)
        return Results.Json(new { error = "Photo storage is not configured." }, statusCode: StatusCodes.Status503ServiceUnavailable);

    if (!request.HasFormContentType)
        return Results.BadRequest(new { error = "Expected multipart/form-data." });

    var form = await request.ReadFormAsync();
    var file = form.Files.GetFile("photo");
    if (file is null || file.Length == 0)
        return Results.BadRequest(new { error = "No photo file was provided." });

    const long maxBytes = 5 * 1024 * 1024;
    if (file.Length > maxBytes)
        return Results.BadRequest(new { error = "Photo must be 5 MB or smaller." });

    var extensionsByType = new Dictionary<string, string>
    {
        ["image/jpeg"] = "jpg",
        ["image/png"] = "png",
        ["image/webp"] = "webp"
    };
    if (!extensionsByType.TryGetValue(file.ContentType, out var extension))
        return Results.BadRequest(new { error = "Photo must be JPG, PNG, or WEBP." });

    var userId = CurrentUserId(http);
    var brand = await db.Brands.FirstOrDefaultAsync(b => b.UserId == userId);
    if (brand is null)
        return Results.NotFound(new { error = "No brand profile found for this account." });

    var containerClient = blobServiceClient.GetBlobContainerClient(PhotosContainerName);
    await containerClient.CreateIfNotExistsAsync();

    var previousBlobName = brand.LogoBlobName;
    var newBlobName = $"brands/{userId}/{Guid.NewGuid()}.{extension}";
    var blobClient = containerClient.GetBlobClient(newBlobName);
    await using (var stream = file.OpenReadStream())
    {
        await blobClient.UploadAsync(stream, new BlobHttpHeaders { ContentType = file.ContentType });
    }

    brand.LogoBlobName = newBlobName;
    await db.SaveChangesAsync();

    if (!string.IsNullOrEmpty(previousBlobName))
    {
        await containerClient.GetBlobClient(previousBlobName).DeleteIfExistsAsync();
    }

    return Results.Ok(new { logoUrl = $"/api/brands/{brand.Id}/photo" });
});

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.Run();

static async Task SignInAsync(HttpContext http, User user)
{
    List<Claim> claims =
    [
        new(ClaimTypes.NameIdentifier, user.Id.ToString()),
        new(ClaimTypes.Email, user.Email),
        new(ClaimTypes.Role, user.Role)
    ];
    var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
    await http.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));
}

static Guid CurrentUserId(HttpContext http) => Guid.Parse(http.User.FindFirstValue(ClaimTypes.NameIdentifier)!);

static string? NormalizeOrNull(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

record RegisterRequest(string Email, string Password, string Role, string? DisplayName, string? Gender);
record LoginRequest(string Email, string Password);
record UpdateCreatorProfileRequest(
    string? DisplayName,
    string? Bio,
    string? InstagramHandle,
    string? YouTubeHandle,
    string? TikTokHandle,
    string? FacebookHandle,
    bool? OffersUgc,
    CreatorPortfolioItemRequest?[]? PortfolioItems,
    List<string>? AgeGroups,
    List<string>? Niches,
    List<string>? PromoteCategories,
    CreatorChannelMetricRequest?[]? ChannelMetrics);
record CreatorPortfolioItemRequest(string? Id, string? Title, string? Platform, string? Format, string? Url, string? ViewsLabel, bool? IsUgc);
record CreatorChannelMetricRequest(string? Platform, int? Followers, int? Reach30d);
record UpdateBrandProfileRequest(
    string? CompanyName,
    string? Industry,
    string? Description,
    string? Website,
    string? Location,
    string? TypicalBudget,
    List<string>? TargetTiers,
    List<string>? TargetPlatforms,
    List<string>? PartnerNiches);
