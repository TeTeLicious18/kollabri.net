namespace Kollabri.Api.Models;

public sealed class CreatorSocialConnection
{
    public Guid CreatorId { get; set; }
    public required string Platform { get; set; }
    public required string ProtectedGrant { get; set; }
    public DateTimeOffset VerifiedAt { get; set; }
    public Guid Version { get; set; } = Guid.NewGuid();
}
