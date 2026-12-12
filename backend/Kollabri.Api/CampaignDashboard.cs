using System.Security.Claims;
using Kollabri.Api.Data;
using Kollabri.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kollabri.Api;

public static class CampaignDashboard
{
    private const int TrendDays = 30;
    private const int OfferPageSize = 24;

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
        dashboard.MapGet("/{campaignId:guid}/offers", GetOffers);
        dashboard.MapPut("/{campaignId:guid}/posts", SavePost);
    }

    private static IQueryable<MarketplaceListing> OwnedCampaigns(KollabriDbContext db, Guid brandId) =>
        db.MarketplaceListings.AsNoTracking().Where(x => x.OwnerId == brandId && x.OwnerRole == "brand");

    private static IQueryable<MarketplaceNegotiation> OwnedNegotiations(KollabriDbContext db, Guid brandId, Guid campaignId) =>
        db.MarketplaceNegotiations.AsNoTracking().Where(x =>
            x.ListingId == campaignId && x.Listing.OwnerId == brandId && x.Listing.OwnerRole == "brand");

    private static IQueryable<MarketplaceNegotiation> AcceptedCollaborations(KollabriDbContext db, Guid brandId, Guid campaignId) =>
        OwnedNegotiations(db, brandId, campaignId).Where(x => x.AcceptedOfferId != null);

    private static async Task<IResult> GetOffers(Guid campaignId, string? view, int? offset, HttpContext http,
        KollabriDbContext db, CancellationToken ct)
    {
        if (!Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var brandId))
            return Results.Unauthorized();
        if (offset is < 0 || view is not (null or "all" or "your_turn"))
            return Results.BadRequest(new { error = "The offer filter or offset is invalid." });

        var campaignMeta = await OwnedCampaigns(db, brandId).Where(x => x.Id == campaignId)
            .Select(x => new { x.Currency, x.Platform, x.ProductValueMinor, x.DeliveryMode, x.CompensationType }).SingleOrDefaultAsync(ct);
        if (campaignMeta is null) return Results.NotFound(new { error = "Campaign not found." });
        var currency = campaignMeta.Currency;

        var query = OwnedNegotiations(db, brandId, campaignId);
        var sharingAudience = CreatorsSharingAudience(db, brandId, campaignId);
        if (view == "your_turn")
            query = query.Where(x => x.AcceptedOfferId == null &&
                x.Entries.Any(offer => offer.Id == x.ActiveOfferId && offer.AuthorId != brandId));
        var threads = await query
            .OrderByDescending(x => x.UpdatedAt).ThenByDescending(x => x.Id)
            .Skip(offset ?? 0).Take(OfferPageSize + 1)
            .Select(x => new
            {
                x.Id, x.InitiatorId, x.InitiatorName, x.AcceptedOfferId,
                OfferId = x.AcceptedOfferId ?? x.ActiveOfferId,
                SharesAudience = sharingAudience.Contains(x.InitiatorId)
            })
            .ToListAsync(ct);
        var page = threads.Take(OfferPageSize).ToArray();
        var creatorIds = page.Select(x => x.InitiatorId).Distinct().ToArray();
        var offerIds = page.Where(x => x.OfferId.HasValue).Select(x => x.OfferId.GetValueOrDefault()).ToArray();
        var profiles = await db.Creators.AsNoTracking().Where(x => creatorIds.Contains(x.UserId))
            .Include(x => x.ChannelMetrics).ToDictionaryAsync(x => x.UserId, ct);
        var offers = await db.MarketplaceEntries.AsNoTracking().Where(x => offerIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, ct);

        var items = page.Select(thread =>
        {
            var creator = profiles.GetValueOrDefault(thread.InitiatorId);
            var offer = thread.OfferId is Guid offerId ? offers.GetValueOrDefault(offerId) : null;
            var terms = offer is { TotalMinor: long total, SpotCount: int count } && offer.NegotiationId == thread.Id
                ? new OfferTerms(total, count, offer.Text) : null;
            var status = thread.AcceptedOfferId.HasValue ? "agreed" : offer is null ? "open"
                : offer.AuthorId == brandId ? "waiting" : "your_turn";
            return new
            {
                negotiationId = thread.Id,
                status,
                creator = new
                {
                    id = creator?.Id, name = creator?.DisplayName ?? thread.InitiatorName,
                    bio = creator?.Bio,
                    offersUgc = creator?.OffersUgc ?? false,
                    niches = creator?.Niches ?? [], ageGroups = creator?.AgeGroups ?? [],
                    channels = OfferChannels(creator, thread.SharesAudience)
                },
                offer = terms
            };
        });
        return Results.Ok(new
        {
            items,
            currency,
            platform = campaignMeta.Platform,
            productValueMinor = campaignMeta.ProductValueMinor,
            deliveryMode = campaignMeta.DeliveryMode,
            compensationType = campaignMeta.CompensationType,
            hasMore = threads.Count > OfferPageSize
        });
    }

    internal static IQueryable<Guid> CreatorsSharingAudience(KollabriDbContext db, Guid brandId, Guid campaignId) =>
        OwnedNegotiations(db, brandId, campaignId)
            .Where(thread => thread.Entries.Any(entry => entry.AuthorId == thread.InitiatorId && entry.Kind == "offer"))
            .Select(thread => thread.InitiatorId);

    internal static List<OfferChannel> OfferChannels(Creator? creator, bool sharesAudience)
    {
        if (creator is null) return [];
        var result = new List<OfferChannel>();
        foreach (var platform in Creator.SupportedPlatforms)
        {
            if (creator.HandleFor(platform) is not string handle) continue;
            var reported = sharesAudience ? creator.ChannelMetrics.Find(x => x.Platform == platform) : null;
            result.Add(new(platform, handle, reported?.Followers, reported?.Reach30d, reported?.ReportedOn));
        }
        return result;
    }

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
    private sealed record OfferTerms(long TotalMinor, int SpotCount, string? Note);
    internal sealed record OfferChannel(string Platform, string Handle, int? Followers, int? Reach30d, DateOnly? ReportedOn);
}
