using AnaComsystem.Data;
using AnaComsystem.DTOs;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public interface IDashboardService
    {
        Task<DashboardMetricsDto> GetMetricsAsync(int? hotelId = null);
    }

    public class DashboardService : IDashboardService
    {
        private readonly ApplicationDbContext _context;

        public DashboardService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<DashboardMetricsDto> GetMetricsAsync(int? hotelId = null)
        {
            var complaintsQuery = _context.Complaints
                .Include(c => c.Hotel)
                .Include(c => c.User)
                .Include(c => c.ComplaintSentimentAnalyses)
                .AsQueryable();

            var reviewsQuery = _context.Reviews
                .Include(r => r.Hotel)
                .Include(r => r.User)
                .Include(r => r.SentimentAnalyses)
                .AsQueryable();

            if (hotelId.HasValue && hotelId.Value > 0)
            {
                complaintsQuery = complaintsQuery.Where(c => c.HotelId == hotelId.Value);
                reviewsQuery = reviewsQuery.Where(r => r.HotelId == hotelId.Value);
            }

            var complaints = await complaintsQuery.ToListAsync();
            var reviews = await reviewsQuery.ToListAsync();

            // Category counts
            var categoryCounts = complaints
                .GroupBy(c => string.IsNullOrWhiteSpace(c.Category) ? "General" : c.Category)
                .ToDictionary(g => g.Key, g => g.Count());

            // Sentiment counts (from both complaints and reviews)
            var sentimentCounts = new Dictionary<string, int>
            {
                { "Positive", 0 },
                { "Neutral", 0 },
                { "Negative", 0 }
            };

            foreach (var c in complaints)
            {
                var s = c.ComplaintSentimentAnalyses.OrderByDescending(x => x.ProcessedDate).FirstOrDefault()?.Sentiment;
                if (!string.IsNullOrEmpty(s) && sentimentCounts.ContainsKey(s))
                    sentimentCounts[s]++;
                else
                    sentimentCounts["Neutral"]++;
            }

            foreach (var r in reviews)
            {
                var s = r.SentimentAnalyses.OrderByDescending(x => x.ProcessedDate).FirstOrDefault()?.Sentiment;
                if (!string.IsNullOrEmpty(s) && sentimentCounts.ContainsKey(s))
                    sentimentCounts[s]++;
                else
                    sentimentCounts["Neutral"]++;
            }

            // Recent complaints summary
            var recentComplaints = complaints
                .OrderByDescending(c => c.ComplaintDate)
                .Take(10)
                .Select(c =>
                {
                    var sent = c.ComplaintSentimentAnalyses.OrderByDescending(x => x.ProcessedDate).FirstOrDefault();
                    return new ComplaintSummaryDto
                    {
                        ComplaintId = c.ComplaintId,
                        HotelId = c.HotelId,
                        HotelName = c.Hotel?.HotelName ?? "Hotel #" + c.HotelId,
                        GuestName = c.User?.FullName ?? "Guest",
                        Title = c.Category,
                        Description = c.Description,
                        Status = c.Status,
                        Urgency = c.Urgency,
                        PredictedCategory = c.Category,
                        PredictedSentiment = sent?.Sentiment ?? "Neutral",
                        SentimentConfidence = sent != null ? (double)sent.ConfidenceScore : 0.75,
                        CreatedDate = c.ComplaintDate
                    };
                }).ToList();

            // Recent reviews summary
            var recentReviews = reviews
                .OrderByDescending(r => r.ReviewDate)
                .Take(10)
                .Select(r =>
                {
                    var sent = r.SentimentAnalyses.OrderByDescending(x => x.ProcessedDate).FirstOrDefault();
                    return new ReviewSummaryDto
                    {
                        ReviewId = r.ReviewId,
                        HotelId = r.HotelId,
                        HotelName = r.Hotel?.HotelName ?? "Hotel #" + r.HotelId,
                        GuestName = r.User?.FullName ?? "Guest",
                        Rating = r.Rating,
                        Comment = r.Comment,
                        Sentiment = sent?.Sentiment ?? (r.Rating >= 4 ? "Positive" : r.Rating <= 2 ? "Negative" : "Neutral"),
                        ConfidenceScore = sent != null ? (double)sent.ConfidenceScore : 0.8,
                        ReviewDate = r.ReviewDate
                    };
                }).ToList();

            return new DashboardMetricsDto
            {
                TotalComplaints = complaints.Count,
                PendingComplaints = complaints.Count(c => c.Status.Equals("Pending", StringComparison.OrdinalIgnoreCase)),
                InProgressComplaints = complaints.Count(c => c.Status.Equals("In Progress", StringComparison.OrdinalIgnoreCase)),
                ResolvedComplaints = complaints.Count(c => c.Status.Equals("Resolved", StringComparison.OrdinalIgnoreCase)),
                HighUrgencyComplaints = complaints.Count(c => c.Urgency.Equals("High", StringComparison.OrdinalIgnoreCase)),
                TotalReviews = reviews.Count,
                AverageRating = reviews.Any() ? Math.Round(reviews.Average(r => r.Rating), 1) : 0,
                SentimentDistribution = sentimentCounts,
                CategoryDistribution = categoryCounts,
                RecentComplaints = recentComplaints,
                RecentReviews = recentReviews
            };
        }
    }
}
