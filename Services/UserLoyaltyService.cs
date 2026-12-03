using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public class UserLoyaltyService : IUserLoyaltyService
    {
        private readonly ApplicationDbContext _context;

        public UserLoyaltyService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<UserLoyaltyResponseDto>> GetAllAsync()
        {
            // Auto-enroll any guest or user who doesn't yet have a loyalty record into Bronze tier (TierId = 1)
            var defaultTier = await _context.LoyaltyTiers.OrderBy(t => t.MinPoints).FirstOrDefaultAsync();
            if (defaultTier != null)
            {
                var existingUserIds = await _context.UserLoyalties.Select(ul => ul.UserId).ToListAsync();
                var unenrolledGuests = await _context.Users
                    .Where(u => !u.IsArchived && (u.Role == "Guest" || u.Role == "User") && !existingUserIds.Contains(u.UserId))
                    .ToListAsync();

                if (unenrolledGuests.Count > 0)
                {
                    foreach (var guest in unenrolledGuests)
                    {
                        _context.UserLoyalties.Add(new UserLoyalty
                        {
                            UserId = guest.UserId,
                            TierId = defaultTier.TierId,
                            Points = 0
                        });
                    }
                    await _context.SaveChangesAsync();
                }
            }

            return await _context.UserLoyalties
                .Include(ul => ul.User)
                .Include(ul => ul.Tier)
                .OrderByDescending(ul => ul.Points)
                .ThenByDescending(ul => ul.LoyaltyId)
                .Select(ul => MapToResponse(ul))
                .ToListAsync();
        }

        public async Task<UserLoyaltyResponseDto?> GetByIdAsync(int id)
        {
            var loyalty = await _context.UserLoyalties
                .Include(ul => ul.User)
                .Include(ul => ul.Tier)
                .FirstOrDefaultAsync(ul => ul.LoyaltyId == id);
            return loyalty == null ? null : MapToResponse(loyalty);
        }

        public async Task<UserLoyaltyResponseDto?> GetByUserIdAsync(int userId)
        {
            var loyalty = await _context.UserLoyalties
                .Include(ul => ul.User)
                .Include(ul => ul.Tier)
                .FirstOrDefaultAsync(ul => ul.UserId == userId);

            if (loyalty == null)
            {
                var user = await _context.Users.FindAsync(userId);
                if (user != null && !user.IsArchived)
                {
                    var defaultTier = await _context.LoyaltyTiers.OrderBy(t => t.MinPoints).FirstOrDefaultAsync();
                    if (defaultTier != null)
                    {
                        loyalty = new UserLoyalty
                        {
                            UserId = userId,
                            TierId = defaultTier.TierId,
                            Points = 100 // Welcome enrollment bonus
                        };
                        _context.UserLoyalties.Add(loyalty);
                        await _context.SaveChangesAsync();

                        await _context.Entry(loyalty).Reference(ul => ul.User).LoadAsync();
                        await _context.Entry(loyalty).Reference(ul => ul.Tier).LoadAsync();
                    }
                }
            }

            if (loyalty != null)
            {
                // Reconcile points from actual eligible bookings and reviews
                var eligibleBookings = await _context.Bookings
                    .Where(b => b.UserId == userId && b.Status != "Cancelled")
                    .Include(b => b.Payments)
                    .Include(b => b.Room)
                        .ThenInclude(r => r.RoomType)
                    .ToListAsync();

                var reviewCount = await _context.Reviews.CountAsync(r => r.UserId == userId);

                // 100 base welcome bonus + 1 point per ₱10 spent (10% of stay total) + 50 pts per review
                int calculatedPoints = 100;
                foreach (var b in eligibleBookings)
                {
                    decimal bookingAmount = b.Payments.FirstOrDefault()?.Amount ??
                        ((b.Room?.RoomType?.PricePerNight ?? 0) * Math.Max(1, b.CheckOutDate.DayNumber - b.CheckInDate.DayNumber));
                    calculatedPoints += (int)Math.Floor(bookingAmount / 10m);
                }
                calculatedPoints += (reviewCount * 50);

                if (loyalty.Points < calculatedPoints)
                {
                    loyalty.Points = calculatedPoints;
                    var eligibleTier = await _context.LoyaltyTiers
                        .Where(t => t.MinPoints <= loyalty.Points)
                        .OrderByDescending(t => t.MinPoints)
                        .FirstOrDefaultAsync();

                    if (eligibleTier != null)
                    {
                        loyalty.TierId = eligibleTier.TierId;
                    }
                    await _context.SaveChangesAsync();
                    await _context.Entry(loyalty).Reference(ul => ul.Tier).LoadAsync();
                }
            }

            return loyalty == null ? null : MapToResponse(loyalty);
        }

        public async Task AwardPointsAsync(int userId, int points, string reason = "")
        {
            if (userId <= 0 || points <= 0) return;

            var loyalty = await _context.UserLoyalties
                .FirstOrDefaultAsync(ul => ul.UserId == userId);

            if (loyalty == null)
            {
                var defaultTier = await _context.LoyaltyTiers.OrderBy(t => t.MinPoints).FirstOrDefaultAsync();
                loyalty = new UserLoyalty
                {
                    UserId = userId,
                    TierId = defaultTier?.TierId ?? 1,
                    Points = 100 // Welcome enrollment bonus
                };
                _context.UserLoyalties.Add(loyalty);
            }

            loyalty.Points += points;

            var eligibleTier = await _context.LoyaltyTiers
                .Where(t => t.MinPoints <= loyalty.Points)
                .OrderByDescending(t => t.MinPoints)
                .FirstOrDefaultAsync();

            if (eligibleTier != null)
            {
                loyalty.TierId = eligibleTier.TierId;
            }

            await _context.SaveChangesAsync();
        }

        public async Task<UserLoyaltyResponseDto> CreateAsync(CreateUserLoyaltyDto dto)
        {
            var loyalty = new UserLoyalty
            {
                UserId = dto.UserId,
                TierId = dto.TierId,
                Points = dto.Points
            };

            _context.UserLoyalties.Add(loyalty);
            await _context.SaveChangesAsync();

            await _context.Entry(loyalty).Reference(ul => ul.User).LoadAsync();
            await _context.Entry(loyalty).Reference(ul => ul.Tier).LoadAsync();

            return MapToResponse(loyalty);
        }

        public async Task<UserLoyaltyResponseDto?> UpdateAsync(int id, UpdateUserLoyaltyDto dto)
        {
            var loyalty = await _context.UserLoyalties
                .Include(ul => ul.User)
                .Include(ul => ul.Tier)
                .FirstOrDefaultAsync(ul => ul.LoyaltyId == id);
            if (loyalty == null) return null;

            loyalty.Points = Math.Max(0, dto.Points);

            // If tierId > 0, set directly; else auto-determine based on points
            if (dto.TierId > 0)
            {
                loyalty.TierId = dto.TierId;
            }
            else
            {
                var eligibleTier = await _context.LoyaltyTiers
                    .Where(t => t.MinPoints <= loyalty.Points)
                    .OrderByDescending(t => t.MinPoints)
                    .FirstOrDefaultAsync();
                if (eligibleTier != null)
                {
                    loyalty.TierId = eligibleTier.TierId;
                }
            }

            await _context.SaveChangesAsync();

            await _context.Entry(loyalty).Reference(ul => ul.User).LoadAsync();
            await _context.Entry(loyalty).Reference(ul => ul.Tier).LoadAsync();

            return MapToResponse(loyalty);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var loyalty = await _context.UserLoyalties.FindAsync(id);
            if (loyalty == null) return false;

            _context.UserLoyalties.Remove(loyalty);
            await _context.SaveChangesAsync();

            return true;
        }

        private static UserLoyaltyResponseDto MapToResponse(UserLoyalty ul) => new()
        {
            LoyaltyId = ul.LoyaltyId,
            UserId = ul.UserId,
            TierId = ul.TierId,
            Points = ul.Points,
            FullName = ul.User?.FullName ?? string.Empty,
            Email = ul.User?.Email ?? string.Empty,
            TierName = ul.Tier?.TierName ?? string.Empty,
            DiscountPercent = ul.Tier?.DiscountPercent ?? 0m,
            MinPoints = ul.Tier?.MinPoints ?? 0
        };
    }
}
