using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public class LoyaltyTierService : ILoyaltyTierService
    {
        private readonly ApplicationDbContext _context;

        public LoyaltyTierService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<LoyaltyTierResponseDto>> GetAllAsync()
        {
            return await _context.LoyaltyTiers
                .OrderBy(lt => lt.MinPoints)
                .Select(lt => MapToResponse(lt))
                .ToListAsync();
        }

        public async Task<LoyaltyTierResponseDto?> GetByIdAsync(int id)
        {
            var tier = await _context.LoyaltyTiers.FindAsync(id);
            return tier == null ? null : MapToResponse(tier);
        }

        public async Task<LoyaltyTierResponseDto> CreateAsync(CreateLoyaltyTierDto dto)
        {
            var tier = new LoyaltyTier
            {
                TierName = dto.TierName,
                MinPoints = dto.MinPoints,
                DiscountPercent = dto.DiscountPercent
            };

            _context.LoyaltyTiers.Add(tier);
            await _context.SaveChangesAsync();

            return MapToResponse(tier);
        }

        public async Task<LoyaltyTierResponseDto?> UpdateAsync(int id, UpdateLoyaltyTierDto dto)
        {
            var tier = await _context.LoyaltyTiers.FindAsync(id);
            if (tier == null) return null;

            tier.TierName = dto.TierName;
            tier.MinPoints = dto.MinPoints;
            tier.DiscountPercent = dto.DiscountPercent;

            await _context.SaveChangesAsync();

            return MapToResponse(tier);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var tier = await _context.LoyaltyTiers.FindAsync(id);
            if (tier == null) return false;

            _context.LoyaltyTiers.Remove(tier);
            await _context.SaveChangesAsync();

            return true;
        }

        private static LoyaltyTierResponseDto MapToResponse(LoyaltyTier tier) => new()
        {
            TierId = tier.TierId,
            TierName = tier.TierName,
            MinPoints = tier.MinPoints,
            DiscountPercent = tier.DiscountPercent
        };    }
}

