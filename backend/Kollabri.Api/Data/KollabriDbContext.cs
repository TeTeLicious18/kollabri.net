using Kollabri.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Kollabri.Api.Data;

public class KollabriDbContext(DbContextOptions<KollabriDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Brand> Brands => Set<Brand>();
    public DbSet<Creator> Creators => Set<Creator>();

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
        });
    }
}
