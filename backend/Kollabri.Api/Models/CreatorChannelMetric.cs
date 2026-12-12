namespace Kollabri.Api.Models;

public sealed class CreatorChannelMetric
{
    public Guid CreatorId { get; init; }
    public required string Platform { get; init; }
    public int? Followers { get; set; }
    public int? Reach30d { get; set; }
    public DateOnly ReportedOn { get; set; }
}
