namespace Kollabri.Api.Models;

// A brand or creator account. Role-specific details live in Brand/Creator.
public class User
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string Email { get; set; }
    public string PasswordHash { get; set; } = string.Empty;
    public required string Role { get; set; } // "brand" or "creator"
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
