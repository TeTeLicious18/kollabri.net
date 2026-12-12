using Kollabri.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kollabri.Api.Data;

public class KollabriDbContext(DbContextOptions<KollabriDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Brand> Brands => Set<Brand>();
    public DbSet<Creator> Creators => Set<Creator>();
    public DbSet<CreatorChannelMetric> CreatorChannelMetrics => Set<CreatorChannelMetric>();
    public DbSet<CreatorSocialConnection> CreatorSocialConnections => Set<CreatorSocialConnection>();
    public DbSet<MarketplaceListing> MarketplaceListings => Set<MarketplaceListing>();
    public DbSet<MarketplaceNegotiation> MarketplaceNegotiations => Set<MarketplaceNegotiation>();
    public DbSet<MarketplaceEntry> MarketplaceEntries => Set<MarketplaceEntry>();
    public DbSet<CampaignPostMetric> CampaignPostMetrics => Set<CampaignPostMetric>();
    public DbSet<CampaignPostSnapshot> CampaignPostSnapshots => Set<CampaignPostSnapshot>();
    public DbSet<BrandShortlistItem> BrandShortlistItems => Set<BrandShortlistItem>();
    public DbSet<CollaborationReview> CollaborationReviews => Set<CollaborationReview>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(entity =>
        {
            entity.HasIndex(u => u.Email).IsUnique();
        });

        modelBuilder.Entity<Brand>(entity =>
        {
            entity.HasOne(b => b.User).WithMany().HasForeignKey(b => b.UserId).OnDelete(DeleteBehavior.Cascade);
            entity.HasIndex(b => b.UserId).IsUnique();
        });

        modelBuilder.Entity<Creator>(entity =>
        {
            entity.HasOne(c => c.User).WithMany().HasForeignKey(c => c.UserId).OnDelete(DeleteBehavior.Cascade);
            entity.HasIndex(c => c.UserId).IsUnique();
            entity.Property(c => c.PortfolioJson).HasColumnType("jsonb");
        });

        modelBuilder.Entity<CreatorChannelMetric>(entity =>
        {
            entity.HasKey(x => new { x.CreatorId, x.Platform });
            entity.HasOne<Creator>().WithMany(x => x.ChannelMetrics)
                .HasForeignKey(x => x.CreatorId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<CreatorSocialConnection>(entity =>
        {
            entity.HasKey(x => new { x.CreatorId, x.Platform });
            entity.HasOne<Creator>().WithMany().HasForeignKey(x => x.CreatorId).OnDelete(DeleteBehavior.Cascade);
            entity.HasIndex(x => x.VerifiedAt);
            entity.Property(x => x.Version).IsConcurrencyToken();
        });

        modelBuilder.Entity<MarketplaceListing>(entity =>
        {
            entity.HasOne<User>().WithMany().HasForeignKey(x => x.OwnerId).OnDelete(DeleteBehavior.Restrict);
            entity.HasIndex(x => new { x.CreatedAt, x.Id });
        });

        modelBuilder.Entity<MarketplaceNegotiation>(entity =>
        {
            entity.HasOne(x => x.Listing).WithMany().HasForeignKey(x => x.ListingId).OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<User>().WithMany().HasForeignKey(x => x.InitiatorId).OnDelete(DeleteBehavior.Restrict);
            entity.HasIndex(x => new { x.ListingId, x.InitiatorId }).IsUnique();
            entity.Property(x => x.Revision).IsConcurrencyToken();
        });

        modelBuilder.Entity<MarketplaceEntry>(entity =>
        {
            entity.HasOne<MarketplaceNegotiation>().WithMany(x => x.Entries)
                .HasForeignKey(x => x.NegotiationId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<User>().WithMany().HasForeignKey(x => x.AuthorId).OnDelete(DeleteBehavior.Restrict);
            entity.HasIndex(x => new { x.NegotiationId, x.Sequence }).IsUnique();
        });

        modelBuilder.Entity<CampaignPostMetric>(entity =>
        {
            entity.HasKey(x => new { x.NegotiationId, x.PostUrl });
            entity.Property(x => x.PostUrl).HasMaxLength(500);
            entity.HasOne(x => x.Negotiation).WithMany().HasForeignKey(x => x.NegotiationId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<CampaignPostSnapshot>(entity =>
        {
            entity.HasKey(x => new { x.NegotiationId, x.PostUrl, x.ObservedOn });
            entity.Property(x => x.PostUrl).HasMaxLength(500);
            entity.HasOne(x => x.Post).WithMany().HasForeignKey(x => new { x.NegotiationId, x.PostUrl })
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<BrandShortlistItem>(entity =>
        {
            entity.HasOne<User>().WithMany().HasForeignKey(x => x.BrandUserId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<Creator>().WithMany().HasForeignKey(x => x.CreatorId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<MarketplaceListing>().WithMany().HasForeignKey(x => x.CampaignId).OnDelete(DeleteBehavior.SetNull);
            entity.HasIndex(x => new { x.BrandUserId, x.CreatorId, x.CampaignId })
                .IsUnique().AreNullsDistinct(false).HasDatabaseName(GrowthFeatures.ShortlistUniqueKey);
        });

        modelBuilder.Entity<CollaborationReview>(entity =>
        {
            entity.HasOne<MarketplaceNegotiation>().WithMany().HasForeignKey(x => x.NegotiationId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<User>().WithMany().HasForeignKey(x => x.AuthorUserId).OnDelete(DeleteBehavior.Restrict);
            entity.HasOne<User>().WithMany().HasForeignKey(x => x.TargetUserId).OnDelete(DeleteBehavior.Restrict);
            entity.HasIndex(x => new { x.NegotiationId, x.AuthorUserId }).IsUnique()
                .HasDatabaseName(GrowthFeatures.ReviewUniqueKey);
            entity.HasIndex(x => new { x.TargetUserId, x.CreatedAt });
        });
    }
}
