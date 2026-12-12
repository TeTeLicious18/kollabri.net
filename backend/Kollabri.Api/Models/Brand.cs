namespace Kollabri.Api.Models;

public class Brand
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public User? User { get; set; }
    public required string CompanyName { get; set; }
    public string? Website { get; set; }
    public string? Industry { get; set; }
    public string? Description { get; set; }
    public string? Location { get; set; }
    public string? TypicalBudget { get; set; }
    public string? LogoBlobName { get; set; }
    public List<string> TargetTiers { get; set; } = [];
    public List<string> TargetPlatforms { get; set; } = [];
    public List<string> PartnerNiches { get; set; } = [];
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
