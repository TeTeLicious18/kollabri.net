using System.Text.Json;
using Kollabri.Api.Data;
using Microsoft.EntityFrameworkCore;

internal static class CreatorDemo
{
    public static void MapCreatorDemo(this WebApplication app)
    {
        app.MapGet("/demo/creators", async (KollabriDbContext db, CancellationToken cancellationToken) =>
        {
            var profiles = await db.Database.SqlQuery<string>($"""
                SELECT "Profile"::text AS "Value" FROM "CreatorDemoProfiles"
                ORDER BY "InstagramFollowers" DESC, "InstagramHandle"
                LIMIT 50
                """).ToListAsync(cancellationToken);
            return Results.Ok(profiles.Select(profile => JsonSerializer.Deserialize<JsonElement>(profile)).ToArray());
        });
    }
}
