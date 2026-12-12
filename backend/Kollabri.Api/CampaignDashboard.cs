using System.Security.Claims;
using Kollabri.Api.Data;
using Kollabri.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kollabri.Api;

public static class CampaignDashboard
{
    private const int TrendDays = 30;

    public static void MapCampaignDashboard(this WebApplication app)
    {
        var dashboard = app.MapGroup("/brand-dashboard/campaigns")
            .RequireAuthorization("MarketplaceMember")
            .AddEndpointFilter((context, next) =>
            {
                var http = context.HttpContext;
                http.Response.Headers.CacheControl = "no-store";
                return http.User.IsInRole("brand")
                    ? next(context)
                    : ValueTask.FromResult<object?>(Results.StatusCode(StatusCodes.Status403Forbidden));
            });

        dashboard.MapGet("/{campaignId:guid}", GetReport);
        dashboard.MapPut("/{campaignId:guid}/posts", SavePost);
    }

    private static IQueryable<MarketplaceListing> OwnedCampaigns(KollabriDbContext db, Guid brandId) =>
        db.MarketplaceListings.AsNoTracking().Where(x => x.OwnerId == brandId && x.OwnerRole == "brand");

    private static IQueryable<MarketplaceNegotiation> AcceptedCollaborations(KollabriDbContext db, Guid brandId, Guid campaignId) =>
        db.MarketplaceNegotiations.AsNoTracking().Where(x =>
            x.ListingId == campaignId && x.Listing.OwnerId == brandId && x.Listing.OwnerRole == "brand" &&
            x.AcceptedOfferId != null);

    private static async Task<IResult> GetReport(Guid campaignId, HttpContext http, KollabriDbContext db, CancellationToken ct)
    {
        if (!Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var brandId))
            return Results.Unauthorized();

        var campaign = await OwnedCampaigns(db, brandId).Where(x => x.Id == campaignId)
            .Select(x => new { x.Id, x.Title, x.OwnerName, x.Platform, x.ClosedAt }).SingleOrDefaultAsync(ct);
        if (campaign is null) return Results.NotFound(new { error = "Campaign not found." });

        var collaborations = AcceptedCollaborations(db, brandId, campaignId);
        var creators = await collaborations.OrderBy(x => x.InitiatorName).ThenBy(x => x.Id)
            .Select(x => new { x.Id, Name = x.InitiatorName }).ToListAsync(ct);
        var posts = await db.CampaignPostMetrics.AsNoTracking()
            .Where(post => collaborations.Any(x => x.Id == post.NegotiationId))
            .OrderByDescending(x => x.UpdatedAt).ThenBy(x => x.PostUrl)
            .Select(x => new
            {
                x.NegotiationId, x.PostUrl, x.Views, x.Likes, x.Shares, x.HasLink, x.LinkClicks,
                x.PublishedOn, x.ObservedOn, x.UpdatedAt
            })
            .ToListAsync(ct);
        // Include the preceding day to compute the first day in the rolling chart.
        var asOf = DateOnly.FromDateTime(DateTime.UtcNow);
        var recentFrom = asOf.AddDays(-TrendDays);
        var snapshots = await db.CampaignPostSnapshots.AsNoTracking()
            .Where(snapshot => collaborations.Any(x => x.Id == snapshot.NegotiationId))
            .Where(x => x.ObservedOn >= recentFrom ||
                (x.Post.PublishedOn.HasValue && x.ObservedOn < x.Post.PublishedOn.Value.AddDays(TrendDays)))
            .OrderBy(x => x.ObservedOn)
            .Select(x => new { x.NegotiationId, x.PostUrl, x.ObservedOn, x.Views, x.Likes, x.Shares, x.HasLink, x.LinkClicks })
            .ToListAsync(ct);
        var byPost = snapshots.ToLookup(x => (x.NegotiationId, x.PostUrl));
        var postsByCreator = posts.ToLookup(x => x.NegotiationId);

        return Results.Ok(new
        {
            campaign.Id, campaign.Title, campaign.OwnerName, campaign.Platform,
            AsOf = asOf,
            Status = campaign.ClosedAt is null ? "open" : "closed",
            Creators = creators.Select(x => new
            {
                x.Id, x.Name,
                Posts = postsByCreator[x.Id].Select(post => new
                {
                    post.NegotiationId, post.PostUrl, post.Views, post.Likes, post.Shares, post.HasLink,
                    post.LinkClicks, post.PublishedOn, post.ObservedOn, post.UpdatedAt,
                    History = byPost[(post.NegotiationId, post.PostUrl)].Select(day => new
                    {
                        day.ObservedOn, day.Views, day.Likes, day.Shares, day.HasLink, day.LinkClicks
                    })
                })
            })
        });
    }

    private static async Task<IResult> SavePost(Guid campaignId, PostMetricRequest request, HttpContext http,
        KollabriDbContext db, CancellationToken ct)
    {
        if (!Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var brandId))
            return Results.Unauthorized();
        if (!await AcceptedCollaborations(db, brandId, campaignId).AnyAsync(x => x.Id == request.CreatorId, ct))
            return Results.NotFound(new { error = "No accepted collaboration was found for this campaign and creator." });

        if (NormalizePostUrl(request.PostUrl) is not string postUrl)
            return Results.BadRequest(new { error = "Enter a public HTTP or HTTPS post URL (maximum 500 characters)." });
        if (request.Views is < 0 || request.Likes is < 0 || request.Shares is < 0 || request.LinkClicks is < 0 ||
            request.HasLink is not bool hasLink || (!hasLink && request.LinkClicks is not null))
            return Results.BadRequest(new { error = "Use non-negative whole numbers and enter clicks only if the post includes a link." });

        var updatedAt = DateTimeOffset.UtcNow;
        if (request.PublishedOn is not DateOnly publishedOn || request.ObservedOn is not DateOnly observedOn ||
            observedOn < publishedOn || observedOn > DateOnly.FromDateTime(updatedAt.UtcDateTime))
            return Results.BadRequest(new { error = "Enter a publication date and a metric date between publication and today." });

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var postMatched = await db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO "CampaignPostMetrics" ("NegotiationId", "PostUrl", "PublishedOn", "HasLink", "UpdatedAt")
            VALUES ({request.CreatorId}, {postUrl}, {publishedOn}, {hasLink}, {updatedAt})
            ON CONFLICT ("NegotiationId", "PostUrl") DO UPDATE SET
                "PublishedOn" = EXCLUDED."PublishedOn"
            WHERE "CampaignPostMetrics"."PublishedOn" IS NULL OR "CampaignPostMetrics"."PublishedOn" = EXCLUDED."PublishedOn";
            """, ct);
        if (postMatched == 0)
            return Results.Conflict(new { error = "Use the original publication date already recorded for this post." });

        // Older readings can fill the trend without replacing the current KPI values.
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE "CampaignPostMetrics" SET "Views" = {request.Views}, "Likes" = {request.Likes}, "Shares" = {request.Shares},
                "HasLink" = {hasLink}, "LinkClicks" = {request.LinkClicks}, "ObservedOn" = {observedOn}, "UpdatedAt" = {updatedAt}
            WHERE "NegotiationId" = {request.CreatorId} AND "PostUrl" = {postUrl}
                AND ("ObservedOn" IS NULL OR "ObservedOn" <= {observedOn});
            """, ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO "CampaignPostSnapshots" ("NegotiationId", "PostUrl", "ObservedOn", "Views", "Likes", "Shares", "HasLink", "LinkClicks")
            VALUES ({request.CreatorId}, {postUrl}, {observedOn}, {request.Views}, {request.Likes}, {request.Shares}, {hasLink}, {request.LinkClicks})
            ON CONFLICT ("NegotiationId", "PostUrl", "ObservedOn") DO UPDATE SET
                "Views" = EXCLUDED."Views", "Likes" = EXCLUDED."Likes", "Shares" = EXCLUDED."Shares",
                "HasLink" = EXCLUDED."HasLink", "LinkClicks" = EXCLUDED."LinkClicks";
            """, ct);
        await transaction.CommitAsync(ct);
        return Results.NoContent();
    }

    private static string? NormalizePostUrl(string? value)
    {
        var input = value?.Trim();
        if (string.IsNullOrEmpty(input) || input.Length > 500 ||
            !Uri.TryCreate(input, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https") ||
            string.IsNullOrEmpty(uri.Host) || !string.IsNullOrEmpty(uri.UserInfo))
            return null;
        var url = uri.GetLeftPart(UriPartial.Query);
        return url.Length <= 500 ? url : null;
    }

    private sealed record PostMetricRequest(Guid CreatorId, string? PostUrl, int? Views, int? Likes, int? Shares,
        bool? HasLink, int? LinkClicks, DateOnly? PublishedOn, DateOnly? ObservedOn);
}
