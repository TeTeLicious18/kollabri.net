namespace Kollabri.Api.Models;

public sealed class MarketplaceListing
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid OwnerId { get; init; }
    public required string OwnerName { get; init; }
    public required string OwnerRole { get; init; }
    public required string Title { get; init; }
    public required string Description { get; init; }
    public required string Platform { get; init; }
    public required string Format { get; init; }
    public required string Currency { get; init; }
    public int SpotCount { get; init; }
    public long TotalMinor { get; init; }
    public string DeliveryMode { get; init; } = "creator_post";
    public string CompensationType { get; init; } = "paid";
    public string? GiftedProduct { get; init; }
    public long? ProductValueMinor { get; init; }
    public string? BriefHook { get; init; }
    public string? BriefDos { get; init; }
    public string? BriefDonts { get; init; }
    public string? BriefMandatoryTags { get; init; }
    public string UsageRights { get; init; } = "none";
    public DateOnly? StartDate { get; init; }
    public DateOnly? EndDate { get; init; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ClosedAt { get; set; }
}

public sealed class MarketplaceNegotiation
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ListingId { get; init; }
    public MarketplaceListing Listing { get; init; } = null!;
    public Guid InitiatorId { get; init; }
    public required string InitiatorName { get; init; }
    public Guid? ActiveOfferId { get; set; }
    public Guid? AcceptedOfferId { get; set; }
    public string? CollaborationStatus { get; set; }
    public DateOnly? CollaborationDueDate { get; set; }
    public string? CollaborationDeliveryUrl { get; set; }
    public string? CollaborationRevisionNote { get; set; }
    public int CollaborationVersion { get; set; }
    public int Revision { get; set; }
    public int InitiatorReadSequence { get; set; }
    public int OwnerReadSequence { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public List<MarketplaceEntry> Entries { get; } = [];
}

public sealed class MarketplaceEntry
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid NegotiationId { get; init; }
    public Guid AuthorId { get; init; }
    public int Sequence { get; init; }
    public required string Kind { get; init; }
    public string? Text { get; init; }
    public long? TotalMinor { get; init; }
    public int? SpotCount { get; init; }
    public Guid? OfferId { get; init; }
    public DateTimeOffset CreatedAt { get; init; }
}

public sealed class BrandShortlistItem
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid BrandUserId { get; init; }
    public Guid CreatorId { get; init; }
    public Guid? CampaignId { get; set; }
    public string? Note { get; set; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
}

public sealed class CollaborationReview
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid NegotiationId { get; init; }
    public Guid AuthorUserId { get; init; }
    public Guid TargetUserId { get; init; }
    public required string AuthorName { get; init; }
    public required string AuthorRole { get; init; }
    public required string CampaignTitle { get; init; }
    public int Rating { get; init; }
    public bool OnTime { get; init; } = true;
    public bool WouldCollaborateAgain { get; init; } = true;
    public required string Comment { get; init; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
}
