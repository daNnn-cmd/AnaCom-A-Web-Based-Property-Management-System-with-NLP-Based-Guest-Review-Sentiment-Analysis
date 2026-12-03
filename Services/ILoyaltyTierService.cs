using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface ILoyaltyTierService
    {
        Task<IEnumerable<LoyaltyTierResponseDto>> GetAllAsync();
        Task<LoyaltyTierResponseDto?> GetByIdAsync(int id);
        Task<LoyaltyTierResponseDto> CreateAsync(CreateLoyaltyTierDto dto);
        Task<LoyaltyTierResponseDto?> UpdateAsync(int id, UpdateLoyaltyTierDto dto);
        Task<bool> DeleteAsync(int id);
    }
}

