using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface IUserLoyaltyService
    {
        Task<IEnumerable<UserLoyaltyResponseDto>> GetAllAsync();
        Task<UserLoyaltyResponseDto?> GetByIdAsync(int id);
        Task<UserLoyaltyResponseDto?> GetByUserIdAsync(int userId);
        Task<UserLoyaltyResponseDto> CreateAsync(CreateUserLoyaltyDto dto);
        Task<UserLoyaltyResponseDto?> UpdateAsync(int id, UpdateUserLoyaltyDto dto);
        Task<bool> DeleteAsync(int id);
        Task AwardPointsAsync(int userId, int points, string reason = "");
    }
}

