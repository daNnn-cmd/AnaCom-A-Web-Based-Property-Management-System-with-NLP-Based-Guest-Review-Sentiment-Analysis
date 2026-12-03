using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface ISentimentAnalysisService
    {
        Task<IEnumerable<SentimentAnalysisResponseDto>> GetAllAsync();
        Task<SentimentAnalysisResponseDto?> GetByIdAsync(int id);
        Task<SentimentAnalysisResponseDto> CreateAsync(CreateSentimentAnalysisDto dto);
        Task<bool> DeleteAsync(int id);
    }
}

