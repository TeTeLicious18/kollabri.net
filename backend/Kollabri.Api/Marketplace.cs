using System.Globalization;
using System.Security.Claims;
using Kollabri.Api.Data;
using Kollabri.Api.Models;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Kollabri.Api;

public static class Marketplace
{
    private const int ListingPageSize = 24;
    private const int HistoryPageSize = 50;
    private const long MaxTotalMinor = 100_000_000;
    private const int MaxSpots = 100;
    private const int StandardFeeRateBps = 500;

    public static void MapMarketplace(this WebApplication app)
    {
        var listings = app.MapGroup("/listings").AddEndpointFilter(NoStore);
        listings.MapGet("", ListListings);
        listings.MapGet("/{id:guid}", GetListing);
        listings.MapPost("", CreateListing).RequireAuthorization("MarketplaceMember");
        listings.MapPatch("/{id:guid}", CloseListing).RequireAuthorization("MarketplaceMember");
        listings.MapPost("/{id:guid}/negotiations", StartNegotiation).RequireAuthorization("MarketplaceMember");

        var negotiations = app.MapGroup("/negotiations").AddEndpointFilter(NoStore)
            .RequireAuthorization("MarketplaceMember");
        negotiations.MapGet("", ListNegotiations);
        negotiations.MapGet("/unread", CountUnreadMessages);
        negotiations.MapGet("/{id:guid}", GetNegotiation);
        negotiations.MapPost("/{id:guid}/read", MarkRead);
        negotiations.MapPost("/{id:guid}/messages", SendMessage);
        negotiations.MapPost("/{id:guid}/offers", SendOffer);
        negotiations.MapPost("/{id:guid}/offers/{offerId:guid}/decision", DecideOffer);
        negotiations.MapPost("/{id:guid}/collaboration", UpdateCollaboration);
    }

    internal static ValueTask<object?> NoStore(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        context.HttpContext.Response.Headers.CacheControl = "no-store";
        return next(context);
    }

    private static async Task<IResult> ListListings(string? role, string? platform, string? currency, string? q, string? status,
        string? deliveryMode, string? compensationType, Guid? ownerUserId,
        bool? mine, int? offset, HttpContext http, KollabriDbContext db, CancellationToken ct)
    {
        var userId = UserId(http);
        if (mine == true && userId is null) return Results.Unauthorized();
        if ((role is not null && role is not ("creator" or "brand"))
            || (platform is not null && !ValidPlatform(platform))
            || (currency is not null && !ValidCurrency(currency))
            || (deliveryMode is not null && !ValidDeliveryMode(deliveryMode))
            || (compensationType is not null && !ValidCompensationType(compensationType))
            || (status is not null && status != "open")
            || offset is < 0 || q?.Length > 100)
            return BadRequest("One or more listing filters are invalid.");

        var query = db.MarketplaceListings.AsNoTracking();
        if (mine == true) query = query.Where(x => x.OwnerId == userId);
        else if (ownerUserId is Guid targetOwner) query = query.Where(x => x.OwnerId == targetOwner);
        if (mine != true || status == "open") query = query.Where(x => x.ClosedAt == null);
        if (role is not null) query = query.Where(x => x.OwnerRole == role);
        if (platform is not null) query = query.Where(x => x.Platform == platform);
        if (currency is not null) query = query.Where(x => x.Currency == currency);
        if (deliveryMode is not null) query = query.Where(x => x.DeliveryMode == deliveryMode);
        if (compensationType is not null) query = query.Where(x => x.CompensationType == compensationType);
        if (!string.IsNullOrWhiteSpace(q))
        {
            var search = q.Trim().ToLowerInvariant();
            query = query.Where(x => x.Title.ToLower().Contains(search) || x.Description.ToLower().Contains(search)
                || x.OwnerName.ToLower().Contains(search) || x.Format.ToLower().Contains(search));
        }

        var listings = await query.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)
            .Skip(offset ?? 0).Take(ListingPageSize + 1).ToListAsync(ct);
        return Results.Ok(new
        {
            items = listings.Take(ListingPageSize).Select(x => Listing(x, userId)),
            hasMore = listings.Count > ListingPageSize
        });
    }

    private static async Task<IResult> GetListing(Guid id, HttpContext http, KollabriDbContext db, CancellationToken ct)
    {
        var listing = await db.MarketplaceListings.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct);
        if (listing is null) return NotFound("Listing not found.");

        var userId = UserId(http);
        var negotiationId = userId is null || listing.OwnerId == userId ? null : await db.MarketplaceNegotiations
            .Where(x => x.ListingId == id && x.InitiatorId == userId).Select(x => (Guid?)x.Id).SingleOrDefaultAsync(ct);
        return Results.Ok(Listing(listing, userId, negotiationId));
    }

    private static async Task<IResult> CreateListing(ListingRequest request, HttpContext http,
        KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        var role = http.User.FindFirstValue(ClaimTypes.Role)!;
        var title = request.Title?.Trim();
        var description = request.Description?.Trim();
        var format = request.Format?.Trim();
        if (string.IsNullOrEmpty(title) || title.Length > 100
            || string.IsNullOrEmpty(description) || description.Length > 1600
            || string.IsNullOrEmpty(format) || format.Length > 80
            || !ValidPlatform(request.Platform) || !ValidCurrency(request.Currency))
            return BadRequest("Enter a title, description, platform, format and supported currency.");

        var deliveryMode = string.IsNullOrWhiteSpace(request.DeliveryMode) ? "creator_post" : request.DeliveryMode.Trim();
        var compensationType = string.IsNullOrWhiteSpace(request.CompensationType) ? "paid" : request.CompensationType.Trim();
        var usageRights = string.IsNullOrWhiteSpace(request.UsageRights) ? "none" : request.UsageRights.Trim();
        var giftedProduct = NormalizeText(request.GiftedProduct, 160);
        var briefHook = NormalizeText(request.BriefHook, 280);
        var briefDos = NormalizeText(request.BriefDos, 600);
        var briefDonts = NormalizeText(request.BriefDonts, 600);
        var briefMandatoryTags = NormalizeText(request.BriefMandatoryTags, 200);
        if (!ValidDeliveryMode(deliveryMode) || !ValidCompensationType(compensationType) || !ValidUsageRights(usageRights))
            return BadRequest("Invalid collaboration mode, compensation type, or usage rights.");
        if (compensationType is "barter" or "barter_plus_fee" && string.IsNullOrEmpty(giftedProduct))
            return BadRequest("Describe the gifted product included in a barter collaboration.");
        if (request.ProductValueMinor is < 0 or > MaxTotalMinor)
            return BadRequest("Enter a valid estimated product value.");

        if (request.SpotCount is < 1 or > MaxSpots) return BadRequest("Enter between 1 and 100 spots.");
        long? totalMinor;
        DateOnly? startDate = null;
        DateOnly? endDate = null;
        if (role == "creator")
        {
            if (compensationType == "barter")
            {
                totalMinor = 0;
            }
            else
            {
                if (request.TotalMinor is not null || request.PricePerSpotMinor is not (> 0 and <= MaxTotalMinor))
                    return BadRequest("Creator listings require a price per spot.");
                totalMinor = request.PricePerSpotMinor.Value * request.SpotCount;
            }
            if (request.StartDate is not null || request.EndDate is not null)
                return BadRequest("Only brand briefs can set a collaboration period.");
        }
        else
        {
            if (request.PricePerSpotMinor is not null)
                return BadRequest("Brand listings require a total budget.");
            if (!TryCalendarDate(request.StartDate, out var start) || !TryCalendarDate(request.EndDate, out var end))
                return BadRequest("Brand briefs require a start and end date in YYYY-MM-DD format.");
            if (start < DateOnly.FromDateTime(DateTime.UtcNow) || end < start)
                return BadRequest("Choose a start date of today or later (UTC) and an end date on or after it.");
            totalMinor = compensationType == "barter" ? (request.TotalMinor ?? 0) : request.TotalMinor;
            startDate = start;
            endDate = end;
        }
        if (totalMinor is null || (compensationType == "barter" ? totalMinor.Value < 0 || totalMinor.Value > MaxTotalMinor : !ValidTerms(totalMinor.Value, request.SpotCount)))
            return BadRequest("Enter a valid amount: at least 0.01 per spot and at most 1,000,000 total.");

        var ownerName = await ProfileName(db, userId, role, ct);
        if (ownerName is null) return Conflict("Complete your profile before publishing a listing.");
        var listing = new MarketplaceListing
        {
            OwnerId = userId, OwnerName = ownerName, OwnerRole = role, Title = title, Description = description,
            Format = format, Platform = request.Platform!, Currency = request.Currency!,
            TotalMinor = totalMinor.Value, SpotCount = request.SpotCount, StartDate = startDate, EndDate = endDate,
            DeliveryMode = deliveryMode, CompensationType = compensationType, GiftedProduct = giftedProduct,
            ProductValueMinor = request.ProductValueMinor, BriefHook = briefHook, BriefDos = briefDos,
            BriefDonts = briefDonts, BriefMandatoryTags = briefMandatoryTags, UsageRights = usageRights
        };
        db.MarketplaceListings.Add(listing);
        await db.SaveChangesAsync(ct);
        return Results.Created($"/api/listings/{listing.Id}", Listing(listing, userId));
    }

    private static async Task<IResult> CloseListing(Guid id, ListingStatusRequest request, HttpContext http,
        KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        if (request.Status != "closed") return BadRequest("The listing status must be 'closed'.");
        var listing = await db.MarketplaceListings.SingleOrDefaultAsync(x => x.Id == id && x.OwnerId == userId, ct);
        if (listing is null) return NotFound("Listing not found.");
        if (listing.ClosedAt is null)
        {
            listing.ClosedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
        }
        return Results.Ok(Listing(listing, userId));
    }

    private static async Task<IResult> StartNegotiation(Guid id, OfferRequest request, HttpContext http,
        KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        var listing = await db.MarketplaceListings.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (listing is null) return NotFound("Listing not found.");
        if (listing.OwnerId == userId || http.User.IsInRole(listing.OwnerRole))
            return Forbidden("Only a member of the opposite role can make an offer on this listing.");

        var existingId = await ExistingNegotiationId(db, id, userId, ct);
        if (existingId is Guid threadId) return AlreadyStarted(threadId);
        if (listing.ClosedAt is not null) return Conflict("This listing is closed to new offers.");
        if (!ValidOfferForListing(request, listing) || request.ReplacesOfferId is not null) return InvalidOffer();

        var partnerName = await ProfileName(db, userId, http.User.FindFirstValue(ClaimTypes.Role)!, ct);
        if (partnerName is null) return Conflict("Complete your profile before making an offer.");
        var thread = new MarketplaceNegotiation
        {
            ListingId = id, Listing = listing, InitiatorId = userId, InitiatorName = partnerName
        };
        db.MarketplaceNegotiations.Add(thread);
        thread.ActiveOfferId = Append(db, thread, userId, "offer", request.Note?.Trim(),
            request.TotalMinor, request.SpotCount).Id;

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex, "IX_MarketplaceNegotiations_ListingId_InitiatorId"))
        {
            var winner = await ExistingNegotiationId(db, id, userId, ct);
            return winner is Guid winnerId ? AlreadyStarted(winnerId) : Conflict("A negotiation was already started.");
        }
        return Results.Created($"/api/negotiations/{thread.Id}", await ViewThread(db, thread, userId, null, ct));
    }

    private static async Task<IResult> ListNegotiations(HttpContext http, KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        var unread = UnreadMessages(db, userId);
        var threads = await Participating(db, userId).AsNoTracking()
            .OrderByDescending(x => x.UpdatedAt).ThenByDescending(x => x.Id)
            .Select(x => new
            {
                x.Id,
                x.UpdatedAt,
                listingTitle = x.Listing.Title,
                partnerName = x.InitiatorId == userId ? x.Listing.OwnerName : x.InitiatorName,
                unreadCount = unread.Count(entry => entry.NegotiationId == x.Id),
                status = x.AcceptedOfferId != null ? "agreed" : x.ActiveOfferId == null ? "open"
                    : x.Entries.Any(e => e.Id == x.ActiveOfferId && e.AuthorId == userId) ? "waiting" : "your_turn"
            }).ToListAsync(ct);
        return Results.Ok(threads);
    }

    private static async Task<IResult> CountUnreadMessages(HttpContext http, KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        return Results.Ok(new { count = await UnreadMessages(db, userId).CountAsync(ct) });
    }

    private static async Task<IResult> MarkRead(Guid id, ReadRequest request, HttpContext http,
        KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        var query = Participating(db, userId).Where(x => x.Id == id);
        var thread = await query.Select(x => new { x.InitiatorId, x.Revision }).SingleOrDefaultAsync(ct);
        if (thread is null) return NotFound("Conversation not found.");
        var sequence = request.ThroughSequence;
        if (sequence < 1 || sequence > thread.Revision)
            return BadRequest("Enter a sequence from the conversation history.");

        if (thread.InitiatorId == userId)
        {
            await query.Where(x => x.InitiatorReadSequence < sequence)
                .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.InitiatorReadSequence, sequence), ct);
        }
        else
        {
            await query.Where(x => x.OwnerReadSequence < sequence)
                .ExecuteUpdateAsync(setters => setters.SetProperty(x => x.OwnerReadSequence, sequence), ct);
        }

        var lastReadSequence = await query.Select(x => x.InitiatorId == userId
            ? x.InitiatorReadSequence : x.OwnerReadSequence).SingleAsync(ct);
        return Results.Ok(new { lastReadSequence });
    }

    private static async Task<IResult> GetNegotiation(Guid id, int? before, HttpContext http,
        KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        if (before is < 1) return BadRequest("The history cursor must be positive.");
        var thread = await Participating(db, userId).AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct);
        return thread is null ? NotFound("Conversation not found.")
            : Results.Ok(await ViewThread(db, thread, userId, before, ct));
    }

    private static async Task<IResult> SendMessage(Guid id, MessageRequest request, HttpContext http,
        KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        var thread = await Participating(db, userId).SingleOrDefaultAsync(x => x.Id == id, ct);
        if (thread is null) return NotFound("Conversation not found.");
        var text = request.Text?.Trim();
        if (string.IsNullOrEmpty(text) || text.Length > 1200)
            return BadRequest("Enter a message of up to 1,200 characters.");
        Append(db, thread, userId, "message", text);
        return await SaveThread(db, thread, userId, ct);
    }

    private static async Task<IResult> SendOffer(Guid id, OfferRequest request, HttpContext http,
        KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        var thread = await Participating(db, userId).SingleOrDefaultAsync(x => x.Id == id, ct);
        if (thread is null) return NotFound("Conversation not found.");
        if (thread.AcceptedOfferId is not null) return Conflict("This conversation already has an agreed offer.");
        if (!ValidOfferForListing(request, thread.Listing)) return InvalidOffer();
        if (request.ReplacesOfferId != thread.ActiveOfferId) return StaleOffer();

        thread.ActiveOfferId = Append(db, thread, userId, "offer", request.Note?.Trim(), request.TotalMinor,
            request.SpotCount, thread.ActiveOfferId).Id;
        return await SaveThread(db, thread, userId, ct);
    }

    private static async Task<IResult> DecideOffer(Guid id, Guid offerId, OfferDecisionRequest request,
        HttpContext http, KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        var thread = await Participating(db, userId).SingleOrDefaultAsync(x => x.Id == id, ct);
        if (thread is null) return NotFound("Conversation not found.");
        if (request.Action is not ("accept" or "decline")) return BadRequest("Choose 'accept' or 'decline'.");
        if (thread.ActiveOfferId != offerId) return StaleOffer();
        var active = await db.MarketplaceEntries.AsNoTracking().SingleAsync(x => x.Id == offerId, ct);
        if (active.AuthorId == userId) return Forbidden("Only the recipient can decide this offer.");

        var accepted = request.Action == "accept";
        Append(db, thread, userId, accepted ? "accepted" : "declined", offerId: offerId);
        thread.ActiveOfferId = null;
        if (accepted) thread.AcceptedOfferId = offerId;
        return await SaveThread(db, thread, userId, ct);
    }

    private static async Task<IResult> UpdateCollaboration(Guid id, CollaborationRequest request, HttpContext http,
        KollabriDbContext db, CancellationToken ct)
    {
        if (UserId(http) is not Guid userId) return Results.Unauthorized();
        var thread = await Participating(db, userId).SingleOrDefaultAsync(x => x.Id == id, ct);
        if (thread is null) return NotFound("Conversation not found.");
        if (thread.AcceptedOfferId is null) return Conflict("Accept an offer before starting a collaboration.");
        if (request.Action is not ("set_deadline" or "submit" or "request_revision" or "approve")
            || request.Version is null or < 0)
            return BadRequest("Enter a collaboration action and version.");
        if (!http.User.IsInRole(request.Action == "submit" ? "creator" : "brand"))
            return Forbidden(request.Action == "submit" ? "Only the creator can submit delivery."
                : "Only the brand can set deadlines and review delivery.");
        if (request.Version != thread.CollaborationVersion)
            return Conflict("The collaboration changed. Open the latest details and try again.");

        var status = CollaborationStatus(thread);
        string kind;
        string? text = null;
        switch (request.Action)
        {
            case "set_deadline" when status is "in_progress" or "revision_requested":
                if (thread.Listing.EndDate is not null)
                    return Conflict("The deadline is fixed by the end date of this brand brief.");
                if (!TryCalendarDate(request.DueDate, out var date) || date < DateOnly.FromDateTime(DateTime.UtcNow))
                    return BadRequest("Enter a deadline of today or later (UTC), in YYYY-MM-DD format.");
                thread.CollaborationDueDate = date;
                kind = "collaboration_deadline_set";
                text = request.DueDate;
                break;
            case "submit" when status is "in_progress" or "revision_requested":
                var link = request.DeliveryUrl?.Trim();
                if (string.IsNullOrEmpty(link) || link.Length > 2048 || !Uri.TryCreate(link, UriKind.Absolute, out var uri)
                    || uri.Scheme != Uri.UriSchemeHttps || !uri.IsWellFormedOriginalString()
                    || uri.Host.Length == 0 || uri.UserInfo.Length != 0)
                    return BadRequest("Enter a valid HTTPS delivery link of up to 2,048 characters without credentials.");
                thread.CollaborationDeliveryUrl = link;
                thread.CollaborationRevisionNote = null;
                thread.CollaborationStatus = "submitted";
                kind = "collaboration_submitted";
                break;
            case "request_revision" when status == "submitted":
                var note = request.Note?.Trim();
                if (string.IsNullOrEmpty(note) || note.Length > 500)
                    return BadRequest("Describe the requested revision in up to 500 characters.");
                thread.CollaborationRevisionNote = note;
                thread.CollaborationStatus = "revision_requested";
                kind = "collaboration_revision_requested";
                text = note;
                break;
            case "approve" when status == "submitted":
                thread.CollaborationStatus = "approved";
                kind = "collaboration_approved";
                break;
            default:
                return Conflict("This action is not available at the current collaboration stage.");
        }

        thread.CollaborationVersion++;
        Append(db, thread, userId, kind, text);
        return await SaveThread(db, thread, userId, ct);
    }

    private static string CollaborationStatus(MarketplaceNegotiation thread) =>
        thread.CollaborationStatus ?? "in_progress";

    private static async Task<IResult> SaveThread(KollabriDbContext db, MarketplaceNegotiation thread, Guid userId,
        CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict("The conversation changed. Refresh it and try again.");
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex, "IX_MarketplaceEntries_NegotiationId_Sequence"))
        {
            return Conflict("The conversation changed. Refresh it and try again.");
        }
        return Results.Ok(await ViewThread(db, thread, userId, null, ct));
    }

    internal static MarketplaceEntry Append(KollabriDbContext db, MarketplaceNegotiation thread, Guid authorId,
        string kind, string? text = null, long? totalMinor = null, int? spotCount = null, Guid? offerId = null)
    {
        thread.UpdatedAt = DateTimeOffset.UtcNow;
        var entry = new MarketplaceEntry
        {
            NegotiationId = thread.Id, AuthorId = authorId, Sequence = ++thread.Revision, Kind = kind,
            Text = text, TotalMinor = totalMinor, SpotCount = spotCount, OfferId = offerId, CreatedAt = thread.UpdatedAt
        };
        db.MarketplaceEntries.Add(entry);
        return entry;
    }

    internal static async Task<object> ViewThread(KollabriDbContext db, MarketplaceNegotiation thread, Guid userId,
        int? before, CancellationToken ct)
    {
        var history = db.MarketplaceEntries.AsNoTracking()
            .Where(x => x.NegotiationId == thread.Id && x.Sequence <= thread.Revision);
        if (before is int cursor) history = history.Where(x => x.Sequence < cursor);
        var entries = await history.OrderByDescending(x => x.Sequence).Take(HistoryPageSize + 1).ToListAsync(ct);
        var offerId = thread.ActiveOfferId ?? thread.AcceptedOfferId;
        var offer = offerId is null ? null : entries.Find(x => x.Id == offerId) ?? await db.MarketplaceEntries
            .AsNoTracking().SingleAsync(x => x.Id == offerId, ct);
        var reviews = thread.CollaborationStatus == "approved"
            ? await db.CollaborationReviews.AsNoTracking().Where(r => r.NegotiationId == thread.Id).ToListAsync(ct)
            : [];
        var myReview = reviews.Find(r => r.AuthorUserId == userId);
        var partnerReview = reviews.Find(r => r.AuthorUserId != userId);

        return new
        {
            thread.Id,
            thread.Revision,
            thread.UpdatedAt,
            listing = Listing(thread.Listing, userId),
            partnerName = thread.InitiatorId == userId ? thread.Listing.OwnerName : thread.InitiatorName,
            status = thread.AcceptedOfferId is null ? "open" : "agreed",
            currentOffer = thread.ActiveOfferId is not null && offer is not null ? Entry(offer, userId) : null,
            agreement = thread.AcceptedOfferId is not null && offer is not null ? Entry(offer, userId) : null,
            fee = offer?.TotalMinor is long totalMinor ? EstimateFees(totalMinor) : null,
            collaboration = thread.AcceptedOfferId is null ? null : new CollaborationView(CollaborationStatus(thread),
                thread.Listing.EndDate ?? thread.CollaborationDueDate, thread.CollaborationDeliveryUrl, thread.CollaborationRevisionNote,
                thread.CollaborationVersion,
                myReview is null ? null : new ReviewSnippet(myReview.Rating, myReview.OnTime, myReview.WouldCollaborateAgain, myReview.Comment, myReview.CreatedAt),
                partnerReview is null ? null : new ReviewSnippet(partnerReview.Rating, partnerReview.OnTime, partnerReview.WouldCollaborateAgain, partnerReview.Comment, partnerReview.CreatedAt)),
            entries = entries.Take(HistoryPageSize).Reverse().Select(x => Entry(x, userId)),
            hasMore = entries.Count > HistoryPageSize
        };
    }

    private static IQueryable<MarketplaceNegotiation> Participating(KollabriDbContext db, Guid userId) =>
        db.MarketplaceNegotiations.Include(x => x.Listing)
            .Where(x => x.InitiatorId == userId || x.Listing.OwnerId == userId);

    private static IQueryable<MarketplaceEntry> UnreadMessages(KollabriDbContext db, Guid userId) =>
        Participating(db, userId).SelectMany(x => x.Entries.Where(e =>
            e.Kind == "message" && e.AuthorId != userId &&
            e.Sequence > (x.InitiatorId == userId ? x.InitiatorReadSequence : x.OwnerReadSequence)));

    internal static Task<Guid?> ExistingNegotiationId(KollabriDbContext db, Guid listingId, Guid userId, CancellationToken ct) =>
        db.MarketplaceNegotiations.Where(x => x.ListingId == listingId && x.InitiatorId == userId)
            .Select(x => (Guid?)x.Id).SingleOrDefaultAsync(ct);

    private static Task<string?> ProfileName(KollabriDbContext db, Guid userId, string role, CancellationToken ct) =>
        role == "creator"
            ? db.Creators.Where(x => x.UserId == userId).Select(x => (string?)x.DisplayName).SingleOrDefaultAsync(ct)
            : db.Brands.Where(x => x.UserId == userId).Select(x => (string?)x.CompanyName).SingleOrDefaultAsync(ct);

    private static ListingView Listing(MarketplaceListing listing, Guid? userId, Guid? negotiationId = null) =>
        new(listing.Id, listing.OwnerId, listing.OwnerName, listing.OwnerRole, listing.Title, listing.Description, listing.Platform,
            listing.Format, listing.Currency, listing.SpotCount, listing.TotalMinor, listing.StartDate, listing.EndDate, listing.CreatedAt,
            listing.ClosedAt is null ? "open" : "closed", listing.OwnerId == userId, negotiationId,
            listing.DeliveryMode, listing.CompensationType, listing.GiftedProduct, listing.ProductValueMinor,
            listing.BriefHook, listing.BriefDos, listing.BriefDonts, listing.BriefMandatoryTags, listing.UsageRights);

    private static EntryView Entry(MarketplaceEntry entry, Guid userId) =>
        new(entry.Id, entry.Sequence, entry.Kind, entry.AuthorId == userId, entry.Text, entry.TotalMinor,
            entry.SpotCount, entry.OfferId, entry.CreatedAt);

    private static FeeView EstimateFees(long totalMinor)
    {
        var feeMinor = (long)Math.Round(totalMinor * StandardFeeRateBps / 10_000m, MidpointRounding.AwayFromZero);
        return new(StandardFeeRateBps, feeMinor, totalMinor + feeMinor, totalMinor - feeMinor);
    }

    private static Guid? UserId(HttpContext http) =>
        Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    private static bool ValidPlatform(string? platform) => platform is "instagram" or "youtube" or "tiktok" or "facebook";
    private static bool ValidCurrency(string? currency) => currency is "RON" or "EUR";
    private static bool ValidDeliveryMode(string? mode) => mode is "creator_post" or "ugc_only" or "hybrid";
    private static bool ValidCompensationType(string? comp) => comp is "paid" or "barter_plus_fee" or "barter";
    private static bool ValidUsageRights(string? rights) => rights is "none" or "organic_30d" or "organic_90d" or "paid_ads_90d";
    private static string? NormalizeText(string? value, int maxLen)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed)) return null;
        return trimmed.Length <= maxLen ? trimmed : trimmed[..maxLen];
    }
    private static bool TryCalendarDate(string? value, out DateOnly date) =>
        DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out date);
    private static bool ValidTerms(long totalMinor, int spotCount) =>
        spotCount is >= 1 and <= MaxSpots && totalMinor >= spotCount && totalMinor <= MaxTotalMinor;
    private static bool ValidOffer(OfferRequest request) =>
        ValidTerms(request.TotalMinor, request.SpotCount) && (request.Note?.Trim().Length ?? 0) <= 500;
    private static bool ValidOfferForListing(OfferRequest request, MarketplaceListing listing) =>
        listing.CompensationType == "barter"
            ? request.SpotCount is >= 1 and <= MaxSpots && request.TotalMinor is >= 0 and <= MaxTotalMinor && (request.Note?.Trim().Length ?? 0) <= 500
            : ValidOffer(request);
    internal static bool IsUniqueViolation(DbUpdateException ex, string index) =>
        ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } pg && pg.ConstraintName == index;

    private static IResult BadRequest(string error) => Results.BadRequest(new { error });
    private static IResult NotFound(string error) => Results.NotFound(new { error });
    private static IResult Conflict(string error) => Results.Conflict(new { error });
    private static IResult Forbidden(string error) => Results.Json(new { error }, statusCode: StatusCodes.Status403Forbidden);
    private static IResult InvalidOffer() => BadRequest("Enter a valid total for 1–100 spots and a note of up to 500 characters.");
    private static IResult StaleOffer() => Conflict("This offer is no longer active. Refresh the conversation.");
    internal static IResult AlreadyStarted(Guid id) => Results.Conflict(new
    {
        error = "You already have a conversation for this listing.",
        negotiationId = id
    });

    private sealed record ListingRequest(string? Title, string? Description, string? Platform, string? Format,
        string? Currency, int SpotCount, long? PricePerSpotMinor, long? TotalMinor, string? StartDate, string? EndDate,
        string? DeliveryMode, string? CompensationType, string? GiftedProduct, long? ProductValueMinor,
        string? BriefHook, string? BriefDos, string? BriefDonts, string? BriefMandatoryTags, string? UsageRights);
    private sealed record ListingStatusRequest(string? Status);
    private sealed record OfferRequest(long TotalMinor, int SpotCount, string? Note, Guid? ReplacesOfferId);
    private sealed record MessageRequest(string? Text);
    private sealed record ReadRequest(int ThroughSequence);
    private sealed record OfferDecisionRequest(string? Action);
    private sealed record FeeView(int RateBps, long FeeMinor, long BrandTotalMinor, long CreatorNetMinor);
    private sealed record CollaborationRequest(string? Action, int? Version, string? DueDate, string? DeliveryUrl, string? Note);
    private sealed record ReviewSnippet(int Rating, bool OnTime, bool WouldCollaborateAgain, string Comment, DateTimeOffset CreatedAt);
    private sealed record CollaborationView(string Status, DateOnly? DueDate, string? DeliveryUrl, string? RevisionNote, int Version,
        ReviewSnippet? MyReview, ReviewSnippet? PartnerReview);
    private sealed record ListingView(Guid Id, Guid OwnerId, string OwnerName, string OwnerRole, string Title, string Description,
        string Platform, string Format, string Currency, int SpotCount, long TotalMinor, DateOnly? StartDate, DateOnly? EndDate, DateTimeOffset CreatedAt,
        string Status, bool IsMine, Guid? NegotiationId, string DeliveryMode, string CompensationType, string? GiftedProduct,
        long? ProductValueMinor, string? BriefHook, string? BriefDos, string? BriefDonts, string? BriefMandatoryTags, string UsageRights);
    private sealed record EntryView(Guid Id, int Sequence, string Kind, bool IsMine, string? Text, long? TotalMinor,
        int? SpotCount, Guid? OfferId, DateTimeOffset CreatedAt);
}
