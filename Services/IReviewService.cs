using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface IReviewService
    {
        Task<IEnumerable<ReviewResponseDto>> GetAllAsync();
        Task<ReviewResponseDto?> GetByIdAsync(int id);
        Task<ReviewResponseDto> CreateAsync(CreateReviewDto dto);
        Task<ReviewResponseDto?> UpdateAsync(int id, UpdateReviewDto dto);
        Task<bool> DeleteAsync(int id);
    }
}

