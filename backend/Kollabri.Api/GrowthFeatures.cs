using System.Security.Claims;
using System.Text.Json;
using Kollabri.Api.Data;
using Kollabri.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kollabri.Api;

public static class GrowthFeatures
{
    internal const string ShortlistUniqueKey = "UX_BrandShortlistItems_Brand_Creator_Campaign";
    internal const string ReviewUniqueKey = "UX_CollaborationReviews_Negotiation_Author";

    public static void MapGrowthFeatures(this WebApplication app)
    {
        // Brand-to-creator direct invite into an active brand campaign brief
        app.MapPost("/listings/{id:guid}/invite", InviteCreatorToCampaign)
            .RequireAuthorization("MarketplaceMember").AddEndpointFilter(Marketplace.NoStore);

        // Brand shortlists (save creators for campaigns & compare Est. CPM)
        var shortlists = app.MapGroup("/shortlists").RequireAuthorization("MarketplaceMember")
            .AddEndpointFilter(Marketplace.NoStore);
        shortlists.MapGet("", ListShortlists);
        shortlists.MapPost("", UpsertShortlist);
        shortlists.MapDelete("/{creatorId:guid}", RemoveShortlist);

        // Verified collaboration reviews (unlocked only after CollaborationStatus == "approved")
        app.MapPost("/negotiations/{id:guid}/reviews", SubmitCollaborationReview)
            .RequireAuthorization("MarketplaceMember").AddEndpointFilter(Marketplace.NoStore);
        app.MapGet("/reviews/creator/{creatorId:guid}", GetCreatorReviews);
        app.MapGet("/reviews/brand/{brandId:guid}", GetBrandReviews);
    }

    private static Guid? UserId(HttpContext http) =>
        Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    private static async Task<IResult> InviteCreatorToCampaign(Guid id, CampaignInviteRequest request, HttpContext http,
        KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid brandUserId) return Results.Unauthorized();
        if (!http.User.IsInRole("brand"))
            return Results.Json(new { error = "Only signed-in brands can invite creators to a campaign." }, statusCode: StatusCodes.Status403Forbidden);

        var listing = await db.MarketplaceListings.SingleOrDefaultAsync(x => x.Id == id && x.OwnerId == brandUserId && x.OwnerRole == "brand", ct);
        if (listing is null) return Results.NotFound(new { error = "Campaign brief not found on your brand account." });
        if (listing.ClosedAt is not null) return Results.Conflict(new { error = "This campaign brief is closed." });

        var creator = await db.Creators.AsNoTracking().SingleOrDefaultAsync(c => c.Id == request.CreatorId, ct);
        if (creator is null) return Results.NotFound(new { error = "Creator profile not found." });

        var existing = await Marketplace.ExistingNegotiationId(db, id, creator.UserId, ct);
        if (existing is Guid existingThreadId)
            return Marketplace.AlreadyStarted(existingThreadId);

        var spotCount = request.SpotCount ?? listing.SpotCount;
        var totalMinor = request.TotalMinor ?? listing.TotalMinor;
        if (spotCount is < 1 or > 100 || (listing.CompensationType == "barter" ? totalMinor < 0 : totalMinor < spotCount) || totalMinor > 100_000_000)
            return Results.BadRequest(new { error = "Enter valid offer terms for this invite." });

        var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        if (note?.Length > 500) return Results.BadRequest(new { error = "Keep the invite note under 500 characters." });

        var thread = new MarketplaceNegotiation
        {
            ListingId = id,
            Listing = listing,
            InitiatorId = creator.UserId,
            InitiatorName = creator.DisplayName
        };
        db.MarketplaceNegotiations.Add(thread);
        thread.ActiveOfferId = Marketplace.Append(db, thread, brandUserId, "offer", note, totalMinor, spotCount).Id;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (Marketplace.IsUniqueViolation(ex, "IX_MarketplaceNegotiations_ListingId_InitiatorId"))
        {
            var winner = await Marketplace.ExistingNegotiationId(db, id, creator.UserId, ct);
            return winner is Guid winnerId ? Marketplace.AlreadyStarted(winnerId)
                : Results.Conflict(new { error = "A conversation was already started." });
        }

        return Results.Created($"/api/negotiations/{thread.Id}", await Marketplace.ViewThread(db, thread, brandUserId, null, ct));
    }

    private static async Task<IResult> ListShortlists(Guid? campaignId, HttpContext http, KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid brandUserId) return Results.Unauthorized();
        if (!http.User.IsInRole("brand"))
            return Results.Json(new { error = "Shortlists are available to brand accounts." }, statusCode: StatusCodes.Status403Forbidden);

        var query = db.BrandShortlistItems.AsNoTracking().Where(x => x.BrandUserId == brandUserId);
        if (campaignId is Guid cid)
        {
            if (!await db.MarketplaceListings.AnyAsync(l => l.Id == cid && l.OwnerId == brandUserId && l.OwnerRole == "brand", ct))
                return Results.NotFound(new { error = "Campaign brief not found on your brand account." });
            query = query.Where(x => x.CampaignId == cid || x.CampaignId == null);
        }
        var saved = await query.OrderByDescending(x => x.CreatedAt).ToListAsync(ct);

        var creatorIds = saved.Select(x => x.CreatorId).Distinct().ToArray();
        var creators = await db.Creators.AsNoTracking().Include(c => c.ChannelMetrics)
            .Where(c => creatorIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, ct);
        var creatorUserIds = creators.Values.Select(c => c.UserId).Distinct().ToArray();
        var sharingAudience = campaignId is Guid selectedCampaign
            ? (await CampaignDashboard.CreatorsSharingAudience(db, brandUserId, selectedCampaign)
                .Where(userId => creatorUserIds.Contains(userId)).ToListAsync(ct)).ToHashSet()
            : new HashSet<Guid>();

        var rates = await db.MarketplaceListings.AsNoTracking()
            .Where(l => l.OwnerRole == "creator" && l.ClosedAt == null && creatorUserIds.Contains(l.OwnerId))
            .OrderBy(l => l.TotalMinor)
            .ToListAsync(ct);
        var reviewsByTarget = (await db.CollaborationReviews.AsNoTracking()
            .Where(r => creatorUserIds.Contains(r.TargetUserId)).ToListAsync(ct))
            .ToLookup(r => r.TargetUserId);
        var approvedByUser = (await db.MarketplaceNegotiations.AsNoTracking()
            .Where(n => n.CollaborationStatus == "approved" && (creatorUserIds.Contains(n.InitiatorId) || creatorUserIds.Contains(n.Listing.OwnerId)))
            .Select(n => new { n.InitiatorId, OwnerId = n.Listing.OwnerId }).ToListAsync(ct));

        var items = saved.Where(s => creators.ContainsKey(s.CreatorId)).Select(s =>
        {
            var c = creators[s.CreatorId];
            var lowestRate = rates.FirstOrDefault(r => r.OwnerId == c.UserId);
            var userReviews = reviewsByTarget[c.UserId].ToArray();
            var completed = approvedByUser.Count(n => n.InitiatorId == c.UserId || n.OwnerId == c.UserId);
            return new
            {
                s.Id,
                s.CreatorId,
                s.CampaignId,
                s.Note,
                s.CreatedAt,
                creator = new
                {
                    c.Id,
                    c.UserId,
                    c.DisplayName,
                    c.Bio,
                    c.OffersUgc,
                    c.Niches,
                    c.AgeGroups,
                    AvatarUrl = c.AvatarBlobName != null ? $"/api/creators/{c.Id}/photo" : null,
                    channels = CampaignDashboard.OfferChannels(c, sharingAudience.Contains(c.UserId)),
                    lowestRate = lowestRate is null ? null : new
                    {
                        lowestRate.Id,
                        lowestRate.Title,
                        lowestRate.Platform,
                        lowestRate.Format,
                        lowestRate.Currency,
                        lowestRate.SpotCount,
                        lowestRate.TotalMinor,
                        lowestRate.DeliveryMode
                    },
                    trustSummary = BuildTrustSummary("creator", completed, userReviews, c.OffersUgc, 0)
                }
            };
        });

        return Results.Ok(new { items });
    }

    private static async Task<IResult> UpsertShortlist(ShortlistRequest request, HttpContext http, KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid brandUserId) return Results.Unauthorized();
        if (!http.User.IsInRole("brand"))
            return Results.Json(new { error = "Only brands can shortlist creators." }, statusCode: StatusCodes.Status403Forbidden);

        if (!await db.Creators.AnyAsync(c => c.Id == request.CreatorId, ct))
            return Results.NotFound(new { error = "Creator profile not found." });

        if (request.CampaignId is Guid cid && !await db.MarketplaceListings.AnyAsync(l => l.Id == cid && l.OwnerId == brandUserId, ct))
            return Results.BadRequest(new { error = "Selected campaign was not found on your account." });

        var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        if (note?.Length > 280) note = note[..280];

        var existing = await db.BrandShortlistItems.FirstOrDefaultAsync(
            x => x.BrandUserId == brandUserId && x.CreatorId == request.CreatorId && x.CampaignId == request.CampaignId, ct);
        if (existing is not null)
        {
            existing.Note = note;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { id = existing.Id, creatorId = existing.CreatorId, campaignId = existing.CampaignId, status = "updated" });
        }

        var item = new BrandShortlistItem
        {
            BrandUserId = brandUserId,
            CreatorId = request.CreatorId,
            CampaignId = request.CampaignId,
            Note = note
        };
        db.BrandShortlistItems.Add(item);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (Marketplace.IsUniqueViolation(ex, ShortlistUniqueKey))
        {
            return Results.Conflict(new { error = "This creator was just shortlisted. Reload before editing the note." });
        }
        return Results.Created($"/api/shortlists/{item.CreatorId}", new { id = item.Id, creatorId = item.CreatorId, campaignId = item.CampaignId, status = "saved" });
    }

    private static async Task<IResult> RemoveShortlist(Guid creatorId, Guid? campaignId, HttpContext http, KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid brandUserId) return Results.Unauthorized();
        if (!http.User.IsInRole("brand"))
            return Results.Json(new { error = "Only brands can remove shortlisted creators." }, statusCode: StatusCodes.Status403Forbidden);
        await db.BrandShortlistItems.Where(x =>
            x.BrandUserId == brandUserId && x.CreatorId == creatorId && x.CampaignId == campaignId).ExecuteDeleteAsync(ct);
        return Results.NoContent();
    }

    private static async Task<IResult> SubmitCollaborationReview(Guid id, ReviewRequest request, HttpContext http, KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        var role = http.User.FindFirstValue(ClaimTypes.Role) ?? "creator";

        var thread = await db.MarketplaceNegotiations.Include(x => x.Listing)
            .SingleOrDefaultAsync(x => x.Id == id && (x.InitiatorId == userId || x.Listing.OwnerId == userId), ct);
        if (thread is null) return Results.NotFound(new { error = "Conversation not found." });
        if (thread.CollaborationStatus != "approved")
            return Results.Conflict(new { error = "Verified reviews unlock only after the collaboration delivery is approved." });

        if (request.Rating is < 1 or > 5)
            return Results.BadRequest(new { error = "Choose a star rating between 1 and 5." });
        var comment = request.Comment?.Trim();
        if (string.IsNullOrEmpty(comment) || comment.Length > 400)
            return Results.BadRequest(new { error = "Write a short review of up to 400 characters." });

        var targetUserId = thread.InitiatorId == userId ? thread.Listing.OwnerId : thread.InitiatorId;
        var authorName = thread.InitiatorId == userId ? thread.InitiatorName : thread.Listing.OwnerName;

        var review = new CollaborationReview
        {
            NegotiationId = id,
            AuthorUserId = userId,
            TargetUserId = targetUserId,
            AuthorName = authorName,
            AuthorRole = role,
            CampaignTitle = thread.Listing.Title,
            Rating = request.Rating,
            OnTime = request.OnTime == true,
            WouldCollaborateAgain = request.WouldCollaborateAgain ?? true,
            Comment = comment
        };
        db.CollaborationReviews.Add(review);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (Marketplace.IsUniqueViolation(ex, ReviewUniqueKey))
        {
            return Results.Conflict(new { error = "You have already submitted a verified review for this collaboration." });
        }

        return Results.Created($"/api/negotiations/{id}/reviews", await Marketplace.ViewThread(db, thread, userId, null, ct));
    }

    private static async Task<IResult> GetCreatorReviews(Guid creatorId, KollabriDbContext db, CancellationToken ct)
    {
        var creator = await db.Creators.AsNoTracking().SingleOrDefaultAsync(c => c.Id == creatorId, ct);
        if (creator is null) return Results.NotFound(new { error = "Creator not found." });
        var reviews = await db.CollaborationReviews.AsNoTracking()
            .Where(r => r.TargetUserId == creator.UserId).OrderByDescending(r => r.CreatedAt).Take(20).ToArrayAsync(ct);
        var completed = await db.MarketplaceNegotiations.AsNoTracking()
            .CountAsync(n => n.CollaborationStatus == "approved" && (n.InitiatorId == creator.UserId || n.Listing.OwnerId == creator.UserId), ct);
        return Results.Ok(BuildTrustSummary("creator", completed, reviews, creator.OffersUgc, 0));
    }

    private static async Task<IResult> GetBrandReviews(Guid brandId, KollabriDbContext db, CancellationToken ct)
    {
        var brand = await db.Brands.AsNoTracking().SingleOrDefaultAsync(b => b.Id == brandId, ct);
        if (brand is null) return Results.NotFound(new { error = "Brand not found." });
        var reviews = await db.CollaborationReviews.AsNoTracking()
            .Where(r => r.TargetUserId == brand.UserId).OrderByDescending(r => r.CreatedAt).Take(20).ToArrayAsync(ct);
        var completed = await db.MarketplaceNegotiations.AsNoTracking()
            .CountAsync(n => n.CollaborationStatus == "approved" && (n.InitiatorId == brand.UserId || n.Listing.OwnerId == brand.UserId), ct);
        var activeBriefs = await db.MarketplaceListings.AsNoTracking()
            .CountAsync(l => l.OwnerId == brand.UserId && l.OwnerRole == "brand" && l.ClosedAt == null, ct);
        return Results.Ok(BuildTrustSummary("brand", completed, reviews, false, activeBriefs));
    }

    internal static object BuildTrustSummary(string role, int completedCount, IReadOnlyList<CollaborationReview> reviews, bool offersUgc, int activeBriefsCount)
    {
        var effectiveCompleted = Math.Max(completedCount, reviews.Count);
        double? avg = reviews.Count > 0 ? Math.Round(reviews.Average(r => r.Rating), 1) : null;
        var onTimeReviews = reviews.Count(r => r.OnTime);
        int? onTimePct = reviews.Count > 0
            ? (int)Math.Round(onTimeReviews * 100.0 / reviews.Count)
            : null;

        var badges = new List<object>();
        if (effectiveCompleted >= 1)
            badges.Add(new { id = "verified_collab", label = $"{effectiveCompleted} Verified {(effectiveCompleted == 1 ? "Collab" : "Collabs")}", tone = "blue" });
        if (avg is >= 4.7 && reviews.Count >= 1)
            badges.Add(new { id = "top_rated", label = $"{(reviews.Count >= 2 ? "Top Rated · " : "Rated ")}{avg:0.0}★", tone = "violet" });
        if (effectiveCompleted >= 1 && onTimePct is >= 90)
            badges.Add(new { id = "on_time", label = role == "brand" ? $"{onTimePct}% On-Time Review" : $"{onTimePct}% On-Time Delivery", tone = "emerald" });
        if (role == "creator" && offersUgc)
            badges.Add(new { id = "ugc_ready", label = "UGC Ready", tone = "cyan" });
        if (role == "brand" && activeBriefsCount > 0)
            badges.Add(new { id = "active_briefs", label = $"{activeBriefsCount} Active {(activeBriefsCount == 1 ? "Brief" : "Briefs")}", tone = "cyan" });

        return new
        {
            completedCount = effectiveCompleted,
            reviewCount = reviews.Count,
            averageRating = avg,
            onTimeRatePct = onTimePct,
            offersUgc,
            badges,
            reviews = reviews.Select(r => new
            {
                r.Id,
                r.AuthorName,
                r.AuthorRole,
                r.CampaignTitle,
                r.Rating,
                r.OnTime,
                r.WouldCollaborateAgain,
                r.Comment,
                r.CreatedAt
            })
        };
    }

    internal static JsonElement ParsePortfolioJson(string? json)
    {
        try
        {
            using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(json) ? "[]" : json);
            return doc.RootElement.Clone();
        }
        catch
        {
            using var fallback = JsonDocument.Parse("[]");
            return fallback.RootElement.Clone();
        }
    }

    private sealed record CampaignInviteRequest(Guid CreatorId, long? TotalMinor, int? SpotCount, string? Note);
    private sealed record ShortlistRequest(Guid CreatorId, Guid? CampaignId, string? Note);
    private sealed record ReviewRequest(int Rating, bool? OnTime, bool? WouldCollaborateAgain, string? Comment);
}
