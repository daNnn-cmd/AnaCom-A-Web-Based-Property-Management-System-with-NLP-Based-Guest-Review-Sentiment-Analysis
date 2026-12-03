using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public class SentimentAnalysisService : ISentimentAnalysisService
    {
        private readonly ApplicationDbContext _context;

        public SentimentAnalysisService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<SentimentAnalysisResponseDto>> GetAllAsync()
        {
            return await _context.SentimentAnalyses
                .Select(s => MapToResponse(s))
                .ToListAsync();
        }

        public async Task<SentimentAnalysisResponseDto?> GetByIdAsync(int id)
        {
            var sentiment = await _context.SentimentAnalyses.FindAsync(id);
            return sentiment == null ? null : MapToResponse(sentiment);
        }

        public async Task<SentimentAnalysisResponseDto> CreateAsync(CreateSentimentAnalysisDto dto)
        {
            var sentiment = new SentimentAnalysis
            {
                ReviewId = dto.ReviewId,
                Sentiment = dto.Sentiment,
                ConfidenceScore = dto.ConfidenceScore,
                ProcessedDate = DateTime.UtcNow
            };

            _context.SentimentAnalyses.Add(sentiment);
            await _context.SaveChangesAsync();

            return MapToResponse(sentiment);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var sentiment = await _context.SentimentAnalyses.FindAsync(id);
            if (sentiment == null) return false;

            _context.SentimentAnalyses.Remove(sentiment);
            await _context.SaveChangesAsync();

            return true;
        }

        private static SentimentAnalysisResponseDto MapToResponse(SentimentAnalysis s) => new()
        {
            SentimentId = s.SentimentId,
            ReviewId = s.ReviewId,
            Sentiment = s.Sentiment,
            ConfidenceScore = s.ConfidenceScore,
            ProcessedDate = s.ProcessedDate
        };    }
}

