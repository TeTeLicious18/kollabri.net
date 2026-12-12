namespace Kollabri.Api.Models;

public class Creator
{
    public static IReadOnlyList<string> SupportedPlatforms { get; } =
        Array.AsReadOnly(new[] { "instagram", "youtube", "tiktok", "facebook" });

    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public User? User { get; set; }
    public required string DisplayName { get; set; }
    public string? Bio { get; set; }
    public string? InstagramHandle { get; set; }
    public string? YouTubeHandle { get; set; }
    public string? TikTokHandle { get; set; }
    public string? FacebookHandle { get; set; }
    public string? Gender { get; set; }
    public string? AvatarBlobName { get; set; }
    public bool OffersUgc { get; set; }
    public string PortfolioJson { get; set; } = "[]";
    public List<CreatorChannelMetric> ChannelMetrics { get; } = [];

    // Multi-select tags from creators.html; stored as native Postgres arrays.
    public List<string> AgeGroups { get; set; } = [];
    public List<string> Niches { get; set; } = [];
    public List<string> PromoteCategories { get; set; } = [];

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public string? HandleFor(string platform) => platform switch
    {
        "instagram" => InstagramHandle,
        "youtube" => YouTubeHandle,
        "tiktok" => TikTokHandle,
        "facebook" => FacebookHandle,
        _ => null
    };
}
