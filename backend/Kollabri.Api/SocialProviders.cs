using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.WebUtilities;

namespace Kollabri.Api;

internal sealed record SocialClient(string Id, string Secret);
internal sealed record SocialTokens(string AccessToken, string? RefreshToken, DateTimeOffset ExpiresAt);
internal sealed record SocialMetrics(long? Followers, long? Reach30d, long? Views30d, long? Likes, long? Posts);
internal sealed record SocialAccount(string Id, string ProfileUrl, SocialMetrics Metrics);
internal sealed class SocialProviderException(string message, bool reconnect = false) : Exception(message)
{
    public bool Reconnect { get; } = reconnect;
}

internal sealed class SocialProviders(HttpClient http, TimeProvider clock)
{
    public static IReadOnlyList<string> Platforms { get; } = ["instagram", "youtube", "tiktok"];
    private const string GoogleScope = "https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly";
    private const string InstagramScope = "instagram_business_basic,instagram_business_manage_insights";
    private const string TikTokScope = "user.info.basic,user.info.profile,user.info.stats";
    private const string InstagramGraph = "https://graph.instagram.com/v27.0";
    private const string GoogleToken = "https://oauth2.googleapis.com/token";
    private const string TikTokToken = "https://open.tiktokapis.com/v2/oauth/token/";

    public static string Authorize(string platform, SocialClient client, string redirect, string state, string verifier)
    {
        var (endpoint, scope) = platform switch
        {
            "instagram" => ("https://www.instagram.com/oauth/authorize", InstagramScope),
            "youtube" => ("https://accounts.google.com/o/oauth2/v2/auth", GoogleScope),
            "tiktok" => ("https://www.tiktok.com/v2/auth/authorize/", TikTokScope),
            _ => throw new ArgumentOutOfRangeException(nameof(platform))
        };
        var query = new Dictionary<string, string?>
        {
            [platform == "tiktok" ? "client_key" : "client_id"] = client.Id,
            ["redirect_uri"] = redirect, ["state"] = state, ["scope"] = scope, ["response_type"] = "code"
        };
        if (platform == "youtube")
        {
            query["access_type"] = "offline";
            query["prompt"] = "consent";
            query["code_challenge_method"] = "S256";
            query["code_challenge"] = WebEncoders.Base64UrlEncode(SHA256.HashData(Encoding.ASCII.GetBytes(verifier)));
        }
        return QueryHelpers.AddQueryString(endpoint, query);
    }

    public async Task<SocialTokens> Exchange(string platform, SocialClient client, string redirect, string code,
        string verifier, CancellationToken ct)
    {
        var form = ClientForm(platform, client);
        form["grant_type"] = "authorization_code";
        form["redirect_uri"] = redirect;
        form["code"] = code;
        if (platform == "youtube") form["code_verifier"] = verifier;
        using var token = await Send(TokenEndpoint(platform), ct, form: form, multipart: platform == "instagram");
        if (platform == "instagram")
        {
            var payload = token.RootElement;
            var data = Property(payload, "data");
            if (data.ValueKind != JsonValueKind.Undefined) payload = OnlyItem(data);
            using var longToken = await Send(QueryHelpers.AddQueryString("https://graph.instagram.com/access_token",
                new Dictionary<string, string?>
                {
                    ["grant_type"] = "ig_exchange_token", ["client_secret"] = client.Secret,
                    ["access_token"] = RequiredText(payload, "access_token")
                }), ct);
            return ReadTokens(longToken.RootElement);
        }

        var result = ReadTokens(token.RootElement);
        if (result.RefreshToken is null)
            throw new SocialProviderException("The platform did not grant ongoing access. Reconnect and approve access.");
        return result;
    }

    public async Task<SocialTokens> Refresh(string platform, SocialClient client, SocialTokens current, CancellationToken ct)
    {
        if (platform == "instagram")
        {
            if (current.ExpiresAt <= clock.GetUtcNow())
                throw new SocialProviderException("Instagram access expired. Connect again.", reconnect: true);
            using var token = await Send(QueryHelpers.AddQueryString("https://graph.instagram.com/refresh_access_token",
                new Dictionary<string, string?> { ["grant_type"] = "ig_refresh_token", ["access_token"] = current.AccessToken }), ct);
            return ReadTokens(token.RootElement);
        }

        var form = ClientForm(platform, client);
        form["grant_type"] = "refresh_token";
        form["refresh_token"] = current.RefreshToken
            ?? throw new SocialProviderException("The connection expired. Connect again.", reconnect: true);
        using var refreshed = await Send(TokenEndpoint(platform), ct, form: form);
        var result = ReadTokens(refreshed.RootElement, platform == "youtube" ? current.RefreshToken : null);
        return result.RefreshToken is not null ? result : throw InvalidResponse();
    }

    public async Task<SocialAccount> ReadAccount(string platform, SocialTokens tokens, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var today = new DateTimeOffset(now.UtcDateTime.Date, TimeSpan.Zero);
        var since = today.AddDays(-30);
        var bearer = tokens.AccessToken;
        switch (platform)
        {
            case "instagram":
            {
                using var user = await Send(InstagramGraph + "/me?fields=user_id,username,followers_count,media_count", ct, bearer);
                var item = user.RootElement;
                var id = RequiredText(item, "user_id", allowNumber: true);
                var name = RequiredText(item, "username");
                if (!Regex.IsMatch(id, @"^\d{1,30}$") || !Regex.IsMatch(name, @"^[a-zA-Z0-9_][a-zA-Z0-9_.]{0,29}$"))
                    throw InvalidResponse();
                var url = QueryHelpers.AddQueryString(InstagramGraph + "/" + id + "/insights",
                    new Dictionary<string, string?>
                    {
                        ["metric"] = "reach", ["period"] = "day", ["metric_type"] = "total_value",
                        ["since"] = since.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture),
                        ["until"] = today.AddSeconds(-1).ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture)
                    });
                using var insights = await Send(url, ct, bearer);
                var metrics = RequiredArray(insights.RootElement, "data");
                long? reach = null;
                foreach (var metric in metrics.EnumerateArray())
                {
                    if (Text(metric, "name") != "reach") continue;
                    reach = Count(Property(metric, "total_value"), "value");
                    break;
                }
                return new(id, "https://www.instagram.com/" + name,
                    new(Count(item, "followers_count"), reach, null, null, Count(item, "media_count")));
            }
            case "youtube":
            {
                using var channels = await Send("https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true", ct, bearer);
                var items = RequiredArray(channels.RootElement, "items");
                if (items.GetArrayLength() != 1)
                    throw new SocialProviderException("Google must return one owned YouTube channel. Choose a channel and reconnect.");
                var channel = items[0];
                var id = RequiredText(channel, "id");
                if (!Regex.IsMatch(id, @"^UC[a-zA-Z0-9_-]{22}$")) throw InvalidResponse();
                var stats = Property(channel, "statistics");
                var url = QueryHelpers.AddQueryString("https://youtubeanalytics.googleapis.com/v2/reports",
                    new Dictionary<string, string?>
                    {
                        ["ids"] = "channel==" + id, ["metrics"] = "views",
                        ["startDate"] = since.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                        ["endDate"] = today.AddDays(-1).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
                    });
                using var analytics = await Send(url, ct, bearer);
                var rows = Property(analytics.RootElement, "rows");
                long? views = null;
                if (rows.ValueKind == JsonValueKind.Array && rows.GetArrayLength() == 1 &&
                    rows[0].ValueKind == JsonValueKind.Array && rows[0].GetArrayLength() == 1)
                    views = ReadCount(rows[0][0]);
                else if (rows.ValueKind != JsonValueKind.Undefined &&
                         (rows.ValueKind != JsonValueKind.Array || rows.GetArrayLength() != 0)) throw InvalidResponse();
                var subscribers = Property(stats, "hiddenSubscriberCount").ValueKind == JsonValueKind.True
                    ? null : Count(stats, "subscriberCount");
                return new(id, "https://www.youtube.com/channel/" + id,
                    new(subscribers, null, views, null, Count(stats, "videoCount")));
            }
            case "tiktok":
            {
                using var user = await Send(
                    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,username,follower_count,likes_count,video_count",
                    ct, bearer);
                var item = Property(Property(user.RootElement, "data"), "user");
                var id = RequiredText(item, "open_id");
                var name = RequiredText(item, "username");
                if (!Regex.IsMatch(name, @"^[a-zA-Z0-9_.]{1,24}$") || name.EndsWith('.')) throw InvalidResponse();
                return new(id, "https://www.tiktok.com/@" + name,
                    new(Count(item, "follower_count"), null, null, Count(item, "likes_count"), Count(item, "video_count")));
            }
            default: throw new ArgumentOutOfRangeException(nameof(platform));
        }
    }

    public async Task Revoke(string platform, SocialClient client, SocialTokens tokens, CancellationToken ct)
    {
        var form = platform == "tiktok" ? ClientForm(platform, client) : new Dictionary<string, string>();
        form["token"] = platform == "youtube" ? tokens.RefreshToken ?? tokens.AccessToken : tokens.AccessToken;
        var endpoint = platform switch
        {
            "youtube" => "https://oauth2.googleapis.com/revoke",
            "tiktok" => "https://open.tiktokapis.com/v2/oauth/revoke/",
            _ => throw new ArgumentOutOfRangeException(nameof(platform))
        };
        using var result = await Send(endpoint, ct, form: form, allowEmpty: true);
    }

    private async Task<JsonDocument> Send(string endpoint, CancellationToken ct, string? token = null,
        Dictionary<string, string>? form = null, bool multipart = false, bool allowEmpty = false)
    {
        using var request = new HttpRequestMessage(form is null ? HttpMethod.Get : HttpMethod.Post, endpoint);
        if (token is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (form is not null)
        {
            if (multipart)
            {
                var content = new MultipartFormDataContent();
                foreach (var (key, value) in form) content.Add(new StringContent(value), key);
                request.Content = content;
            }
            else request.Content = new FormUrlEncodedContent(form);
        }
        try
        {
            using var response = await http.SendAsync(request, ct);
            var body = await response.Content.ReadAsStringAsync(ct);
            var result = string.IsNullOrWhiteSpace(body) ? JsonDocument.Parse("{}") : JsonDocument.Parse(body);
            var error = Property(result.RootElement, "error");
            var errorCode = error.ValueKind == JsonValueKind.String ? error.GetString() : Text(error, "code");
            if (!response.IsSuccessStatusCode || (error.ValueKind != JsonValueKind.Undefined && errorCode != "ok"))
            {
                var reconnect = response.StatusCode == HttpStatusCode.Unauthorized ||
                    errorCode is "invalid_grant" or "access_token_invalid" or "token_expired" ||
                    Property(error, "code").ValueKind == JsonValueKind.Number && Property(error, "code").GetRawText() == "190";
                result.Dispose();
                throw new SocialProviderException(reconnect ? "Platform authorization expired or was revoked. Connect again."
                    : response.StatusCode == HttpStatusCode.TooManyRequests ? "The platform rate limit was reached. Try again later."
                    : "The platform did not accept the request. Check the app permissions and try again.", reconnect);
            }
            if (!allowEmpty && string.IsNullOrWhiteSpace(body))
            {
                result.Dispose();
                throw InvalidResponse();
            }
            return result;
        }
        catch (JsonException) { throw InvalidResponse(); }
        catch (HttpRequestException) { throw new SocialProviderException("The platform is not reachable. Try again later."); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            throw new SocialProviderException("The platform did not respond in time. Try again later.");
        }
    }

    private SocialTokens ReadTokens(JsonElement item, string? oldRefreshToken = null)
    {
        var expires = Count(item, "expires_in");
        if (expires is null or <= 0 or > 31_536_000) throw InvalidResponse();
        return new(RequiredText(item, "access_token"), Text(item, "refresh_token") ?? oldRefreshToken,
            clock.GetUtcNow().AddSeconds(expires.Value));
    }

    private static string TokenEndpoint(string platform) => platform switch
    {
        "instagram" => "https://api.instagram.com/oauth/access_token",
        "youtube" => GoogleToken,
        "tiktok" => TikTokToken,
        _ => throw new ArgumentOutOfRangeException(nameof(platform))
    };

    private static Dictionary<string, string> ClientForm(string platform, SocialClient client) =>
        new() { [platform == "tiktok" ? "client_key" : "client_id"] = client.Id, ["client_secret"] = client.Secret };

    private static JsonElement Property(JsonElement item, string key) =>
        item.ValueKind == JsonValueKind.Object && item.TryGetProperty(key, out var value) ? value : default;

    private static string? Text(JsonElement item, string key) =>
        Property(item, key) is { ValueKind: JsonValueKind.String } value ? value.GetString() : null;

    private static string RequiredText(JsonElement item, string key, bool allowNumber = false)
    {
        var field = Property(item, key);
        var value = allowNumber && field.ValueKind == JsonValueKind.Number ? field.GetRawText() : Text(item, key);
        return !string.IsNullOrWhiteSpace(value) ? value : throw InvalidResponse();
    }

    private static JsonElement RequiredArray(JsonElement item, string key) =>
        Property(item, key) is { ValueKind: JsonValueKind.Array } value ? value : throw InvalidResponse();

    private static JsonElement OnlyItem(JsonElement items) =>
        items.ValueKind == JsonValueKind.Array && items.GetArrayLength() == 1 ? items[0] : throw InvalidResponse();

    private static long? Count(JsonElement item, string key) => ReadCount(Property(item, key));

    private static long? ReadCount(JsonElement value)
    {
        if (value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined) return null;
        long count = 0;
        var valid = value.ValueKind switch
        {
            JsonValueKind.String => long.TryParse(value.GetString(), NumberStyles.None, CultureInfo.InvariantCulture, out count),
            JsonValueKind.Number => value.TryGetInt64(out count),
            _ => false
        };
        return valid && count >= 0 ? count : throw InvalidResponse();
    }

    private static SocialProviderException InvalidResponse() =>
        new("The platform did not return usable account data. Try again later.");
}
