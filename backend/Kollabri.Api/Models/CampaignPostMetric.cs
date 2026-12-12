namespace Kollabri.Api.Models;

public sealed class CampaignPostMetric
{
    public Guid NegotiationId { get; init; }
    public MarketplaceNegotiation Negotiation { get; init; } = null!;
    public required string PostUrl { get; init; }
    public int? Views { get; init; }
    public int? Likes { get; init; }
    public int? Shares { get; init; }
    public bool HasLink { get; init; }
    public int? LinkClicks { get; init; }
    public DateOnly? PublishedOn { get; init; }
    public DateOnly? ObservedOn { get; init; }
    public DateTimeOffset UpdatedAt { get; init; }
}

public sealed class CampaignPostSnapshot
{
    public Guid NegotiationId { get; init; }
    public required string PostUrl { get; init; }
    public CampaignPostMetric Post { get; init; } = null!;
    public DateOnly ObservedOn { get; init; }
    public int? Views { get; init; }
    public int? Likes { get; init; }
    public int? Shares { get; init; }
    public bool HasLink { get; init; }
    public int? LinkClicks { get; init; }
}
