using System.Net;
using System.Text;
using Kollabri.Api;
using Microsoft.AspNetCore.WebUtilities;

const string Redirect = "https://kollabri.example/api/creators/me/connections/youtube/callback";
const string Channel = "UC1234567890123456789012";
var clock = new TestClock();
var client = new SocialClient("fixture_client", "fixture_secret");

var authorization = new Uri(SocialProviders.Authorize("youtube", client, Redirect, "fixture_state", "fixture_verifier"));
var query = QueryHelpers.ParseQuery(authorization.Query);
Check(authorization.Host == "accounts.google.com" && query["redirect_uri"] == Redirect &&
    query["code_challenge_method"] == "S256" && query["state"] == "fixture_state" &&
    query["scope"].ToString().Contains("yt-analytics.readonly", StringComparison.Ordinal) &&
    !authorization.AbsoluteUri.Contains(client.Secret, StringComparison.Ordinal), "Google authorization was not scoped and bound.");

using (var fake = new HttpClient(new Fixture(
    async request =>
    {
        var form = QueryHelpers.ParseQuery(await request.Content!.ReadAsStringAsync());
        Check(request.RequestUri!.Host == "oauth2.googleapis.com" && request.Method == HttpMethod.Post &&
            form["redirect_uri"] == Redirect && form["code_verifier"] == "fixture_verifier", "Missing Google PKCE token exchange.");
        return Json("""{"access_token":"fixture_access","refresh_token":"fixture_refresh","expires_in":3600}""");
    },
    request =>
    {
        Check(request.RequestUri!.Query.Contains("mine=true", StringComparison.Ordinal) &&
            request.Headers.Authorization?.Parameter == "fixture_access", "Channel was not read with the creator's grant.");
        return Task.FromResult(Json($$$"""{"items":[{"id":"{{{Channel}}}","statistics":{"subscriberCount":"0","videoCount":"3"}}]}"""));
    },
    request =>
    {
        var dates = QueryHelpers.ParseQuery(request.RequestUri!.Query);
        Check(dates["ids"] == "channel==" + Channel && dates["startDate"] == "2026-11-12" && dates["endDate"] == "2026-12-11",
            "YouTube did not request the completed 30-day interval for this channel.");
        return Task.FromResult(Json("""{"rows":[[145]]}"""));
    })))
{
    var providers = new SocialProviders(fake, clock);
    var tokens = await providers.Exchange("youtube", client, Redirect, "fixture_code", "fixture_verifier", default);
    var account = await providers.ReadAccount("youtube", tokens, default);
    Check(account.ProfileUrl.EndsWith(Channel, StringComparison.Ordinal) && account.Metrics.Followers == 0 &&
        account.Metrics.Views30d == 145 && account.Metrics.Reach30d is null, "YouTube views were lost or became unique reach.");
}
Console.WriteLine("PASS YouTube PKCE, private channel metrics and distinct views");

using (var fake = new HttpClient(new Fixture(
    request =>
    {
        Check(request.RequestUri!.Host == "api.instagram.com" && request.Content!.Headers.ContentType!.MediaType == "multipart/form-data",
            "Instagram code exchange did not use the documented form.");
        return Task.FromResult(Json("""{"data":[{"access_token":"fixture_short"}]}"""));
    },
    request =>
    {
        var parameters = QueryHelpers.ParseQuery(request.RequestUri!.Query);
        Check(request.RequestUri.Host == "graph.instagram.com" && parameters["grant_type"] == "ig_exchange_token",
            "Instagram was not exchanged for a long-lived token.");
        return Task.FromResult(Json("""{"access_token":"fixture_long","expires_in":5184000}"""));
    },
    _ => Task.FromResult(Json("""{"user_id":"123456789","username":"studio.demo","followers_count":700,"media_count":4}""")),
    request =>
    {
        var parameters = QueryHelpers.ParseQuery(request.RequestUri!.Query);
        Check(request.RequestUri.AbsolutePath.EndsWith("/123456789/insights", StringComparison.Ordinal) &&
            parameters["metric_type"] == "total_value" && request.Headers.Authorization?.Parameter == "fixture_long",
            "Instagram did not request total reach for the connected account.");
        return Task.FromResult(Json("""{"data":[{"name":"reach","total_value":{"value":500},"values":[{"value":400},{"value":350}]}]}"""));
    })))
{
    var providers = new SocialProviders(fake, clock);
    var tokens = await providers.Exchange("instagram", client, Redirect, "fixture_code", "", default);
    var account = await providers.ReadAccount("instagram", tokens, default);
    Check(account.Metrics.Reach30d == 500 && account.Metrics.Views30d is null,
        "Instagram reach must use the provider's total, not summed daily values.");
}
Console.WriteLine("PASS Instagram token exchange and provider-reported reach");

using (var fake = new HttpClient(new Fixture(
    async request =>
    {
        var form = QueryHelpers.ParseQuery(await request.Content!.ReadAsStringAsync());
        Check(form["client_key"] == client.Id && form["refresh_token"] == "fixture_refresh", "TikTok refresh form is incorrect.");
        return Json("""{"access_token":"fixture_new_access","refresh_token":"fixture_new_refresh","expires_in":7200}""");
    },
    request =>
    {
        Check(request.Headers.Authorization?.Parameter == "fixture_new_access", "TikTok used the previous token after refresh.");
        return Task.FromResult(Json("""
            {"data":{"user":{"open_id":"fixture_account","username":"demo_studio","follower_count":1200,"likes_count":4300,"video_count":7}},"error":{"code":"ok"}}
            """));
    },
    _ => Task.FromResult(Json("""{"error":"invalid_grant","error_description":"fixture_diagnostic_must_not_escape"}""", HttpStatusCode.BadRequest)))))
{
    var providers = new SocialProviders(fake, clock);
    var tokens = await providers.Refresh("tiktok", client, new SocialTokens("fixture_access", "fixture_refresh", clock.GetUtcNow()), default);
    var account = await providers.ReadAccount("tiktok", tokens, default);
    Check(tokens.RefreshToken == "fixture_new_refresh" && account.Metrics.Followers == 1200 &&
        account.Metrics.Likes == 4300 && account.Metrics.Reach30d is null, "TikTok data or token rotation was incorrect.");
    try
    {
        await providers.Refresh("tiktok", client, tokens, default);
        throw new InvalidOperationException("Revoked TikTok access was not reported.");
    }
    catch (SocialProviderException error)
    {
        Check(error.Reconnect && !error.Message.Contains("fixture_diagnostic", StringComparison.Ordinal),
            "Provider diagnostics were exposed or revocation was misclassified.");
    }
}
Console.WriteLine("PASS TikTok refresh rotation, available counts and sanitized revocation");

static void Check(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
}

static HttpResponseMessage Json(string body, HttpStatusCode status = HttpStatusCode.OK) =>
    new(status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };

sealed class TestClock : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => new(2026, 12, 12, 12, 0, 0, TimeSpan.Zero);
}

sealed class Fixture(params Func<HttpRequestMessage, Task<HttpResponseMessage>>[] steps) : HttpMessageHandler
{
    private readonly Queue<Func<HttpRequestMessage, Task<HttpResponseMessage>>> pending = new(steps);

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
        pending.Count > 0 ? pending.Dequeue()(request) : throw new InvalidOperationException("Unexpected provider request.");
}
