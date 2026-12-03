using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public class ReviewService : IReviewService
    {
        private readonly ApplicationDbContext _context;
        private readonly IBertNlpService _bertNlpService;
        private readonly ILogger<ReviewService> _logger;

        public ReviewService(
            ApplicationDbContext context,
            IBertNlpService bertNlpService,
            ILogger<ReviewService> logger)
        {
            _context = context;
            _bertNlpService = bertNlpService;
            _logger = logger;
        }

        public async Task<IEnumerable<ReviewResponseDto>> GetAllAsync()
        {
            var reviews = await _context.Reviews
                .Include(r => r.SentimentAnalyses)
                .Include(r => r.ReviewCategoryAssignments)
                    .ThenInclude(rca => rca.Category)
                .Include(r => r.User)
                .OrderByDescending(r => r.ReviewDate)
                .ToListAsync();

            return reviews.Select(MapToResponse);
        }

        public async Task<ReviewResponseDto?> GetByIdAsync(int id)
        {
            var review = await _context.Reviews
                .Include(r => r.SentimentAnalyses)
                .Include(r => r.ReviewCategoryAssignments)
                    .ThenInclude(rca => rca.Category)
                .Include(r => r.User)
                .FirstOrDefaultAsync(r => r.ReviewId == id);

            return review == null ? null : MapToResponse(review);
        }

        public async Task<ReviewResponseDto> CreateAsync(CreateReviewDto dto)
        {
            // Step 1: Multilingual Translation + BERT NLP (Objective 1.3.2.1 & 1.3.2.2)
            NlpAnalysisResultDto? nlp = null;
            try
            {
                nlp = await _bertNlpService.AnalyzeTextAsync(dto.Comment, "Review", dto.Language ?? "auto");
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "BERT NLP failed for review comment, using sentiment fallback");
            }

            // Validate: A guest can write a review after the end date of their reservation (CheckOutDate),
            // but only for 2 days after their stay (CheckOutDate <= today <= CheckOutDate + 2 days).
            // Example: active stay is dated 23 to 25 -> can write guest review till date 27.
            var today = DateOnly.FromDateTime(ComplaintService.PhilippineNow);

            var user = await _context.Users.FindAsync(dto.UserId);
            bool isAdmin = user?.Role?.Equals("Admin", StringComparison.OrdinalIgnoreCase) == true;

            var eligibleBooking = await _context.Bookings
                .Include(b => b.Room)
                    .ThenInclude(r => r.RoomType)
                .Where(b => b.UserId == dto.UserId &&
                            b.Room.RoomType.HotelId == dto.HotelId &&
                            b.Status != "Cancelled" &&
                            b.CheckOutDate <= today &&
                            today <= b.CheckOutDate.AddDays(2))
                .OrderByDescending(b => b.CheckOutDate)
                .FirstOrDefaultAsync();

            int bookingId;
            if (eligibleBooking != null)
            {
                bookingId = eligibleBooking.BookingId;
            }
            else if (isAdmin)
            {
                var anyBooking = await _context.Bookings
                    .Include(b => b.Room)
                        .ThenInclude(r => r.RoomType)
                    .Where(b => b.Room.RoomType.HotelId == dto.HotelId)
                    .OrderByDescending(b => b.BookingId)
                    .FirstOrDefaultAsync();
                bookingId = (dto.BookingId.HasValue && dto.BookingId.Value > 0) ? dto.BookingId.Value : (anyBooking?.BookingId ?? 1);
            }
            else
            {
                var futureBooking = await _context.Bookings
                    .Include(b => b.Room)
                        .ThenInclude(r => r.RoomType)
                    .Where(b => b.UserId == dto.UserId &&
                                b.Room.RoomType.HotelId == dto.HotelId &&
                                b.Status != "Cancelled" &&
                                today < b.CheckOutDate)
                    .OrderBy(b => b.CheckOutDate)
                    .FirstOrDefaultAsync();

                if (futureBooking != null)
                {
                    throw new InvalidOperationException($"You can write a guest review after the end date of your reservation ({futureBooking.CheckOutDate:yyyy-MM-dd}) and up to 2 days after your stay (until {futureBooking.CheckOutDate.AddDays(2):yyyy-MM-dd}).");
                }

                var pastBooking = await _context.Bookings
                    .Include(b => b.Room)
                        .ThenInclude(r => r.RoomType)
                    .Where(b => b.UserId == dto.UserId &&
                                b.Room.RoomType.HotelId == dto.HotelId &&
                                b.Status != "Cancelled")
                    .OrderByDescending(b => b.CheckOutDate)
                    .FirstOrDefaultAsync();

                if (pastBooking != null)
                {
                    throw new InvalidOperationException($"The 2-day review window for your reservation (Checkout: {pastBooking.CheckOutDate:yyyy-MM-dd}) expired on {pastBooking.CheckOutDate.AddDays(2):yyyy-MM-dd}. Reviews must be written within 2 days after checkout.");
                }

                throw new InvalidOperationException("You can only write a guest review after the end date of your reservation and within 2 days after your stay.");
            }

            var review = new Review
            {
                BookingId = bookingId,
                UserId = dto.UserId,
                HotelId = dto.HotelId,
                Rating = dto.Rating,
                Comment = !string.IsNullOrWhiteSpace(nlp?.CleanedText) ? nlp.CleanedText : dto.Comment, // Objective 1.3.2.1: Sanitized text with offensive words removed
                ReviewDate = DateTime.UtcNow
            };

            _context.Reviews.Add(review);
            await _context.SaveChangesAsync();

            // Step 2: Save to SentimentAnalyses table (Objective 1.3.2.1)
            string sentimentVal = nlp?.Sentiment?.Sentiment ?? (dto.Rating >= 4 ? "Positive" : dto.Rating <= 2 ? "Negative" : "Neutral");
            double confidence = nlp?.Sentiment?.ConfidenceScore ?? 0.88;

            var sentiment = new SentimentAnalysis
            {
                ReviewId = review.ReviewId,
                Sentiment = sentimentVal,
                ConfidenceScore = (decimal)confidence,
                ProcessedDate = DateTime.UtcNow
            };

            _context.SentimentAnalyses.Add(sentiment);
            await _context.SaveChangesAsync();

            // Step 3: Save multi-label operational categories to ReviewCategoryAssignments (Objective 1.3.2.2)
            if (nlp?.Categorization?.Categories != null && nlp.Categorization.Categories.Count > 0)
            {
                foreach (var catName in nlp.Categorization.Categories)
                {
                    try
                    {
                        var catEntity = await _context.ComplaintCategories
                            .FirstOrDefaultAsync(x => x.CategoryName == catName);

                        if (catEntity == null)
                        {
                            catEntity = new ComplaintCategory
                            {
                                CategoryName = catName,
                                Description = "BERT Categorized Operational Concern"
                            };
                            _context.ComplaintCategories.Add(catEntity);
                            await _context.SaveChangesAsync();
                        }

                        bool alreadyAssigned = await _context.ReviewCategoryAssignments
                            .AnyAsync(rca => rca.ReviewId == review.ReviewId && rca.CategoryId == catEntity.CategoryId);

                        if (!alreadyAssigned)
                        {
                            _context.ReviewCategoryAssignments.Add(new ReviewCategoryAssignment
                            {
                                ReviewId = review.ReviewId,
                                CategoryId = catEntity.CategoryId,
                                AssignedDate = DateTime.UtcNow
                            });
                        }
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "Could not persist ReviewCategoryAssignment for {Cat}", catName);
                    }
                }
                await _context.SaveChangesAsync();
            }

            // Load User relation and ReviewCategoryAssignments for response
            await _context.Entry(review).Reference(r => r.User).LoadAsync();
            await _context.Entry(review).Collection(r => r.ReviewCategoryAssignments).Query().Include(rca => rca.Category).LoadAsync();

            var response = MapToResponse(review);
            response.TranslatedComment = nlp?.Translated == true ? nlp.TranslatedText : null;
            response.DetectedLanguage = nlp?.DetectedLanguage;
            response.Sentiment = sentimentVal;
            response.ConfidenceScore = confidence;
            if (nlp?.Categorization?.Categories != null && nlp.Categorization.Categories.Count > 0)
            {
                response.Categories = nlp.Categorization.Categories;
                response.PrimaryCategory = nlp.Categorization.PrimaryCategory;
            }

            return response;
        }

        public async Task<ReviewResponseDto?> UpdateAsync(int id, UpdateReviewDto dto)
        {
            var review = await _context.Reviews
                .Include(r => r.SentimentAnalyses)
                .Include(r => r.ReviewCategoryAssignments)
                    .ThenInclude(rca => rca.Category)
                .Include(r => r.User)
                .FirstOrDefaultAsync(r => r.ReviewId == id);

            if (review == null) return null;

            review.Rating = dto.Rating;
            review.Comment = dto.Comment;

            // Re-run NLP
            var nlp = await _bertNlpService.AnalyzeTextAsync(dto.Comment, "Review");
            var existingSent = review.SentimentAnalyses.OrderByDescending(s => s.ProcessedDate).FirstOrDefault();
            if (existingSent != null)
            {
                existingSent.Sentiment = nlp.Sentiment.Sentiment;
                existingSent.ConfidenceScore = (decimal)nlp.Sentiment.ConfidenceScore;
                existingSent.ProcessedDate = DateTime.UtcNow;
            }

            // Update Review Category assignments
            if (nlp?.Categorization?.Categories != null)
            {
                _context.ReviewCategoryAssignments.RemoveRange(review.ReviewCategoryAssignments);
                foreach (var catName in nlp.Categorization.Categories)
                {
                    var catEntity = await _context.ComplaintCategories.FirstOrDefaultAsync(x => x.CategoryName == catName);
                    if (catEntity != null)
                    {
                        _context.ReviewCategoryAssignments.Add(new ReviewCategoryAssignment
                        {
                            ReviewId = review.ReviewId,
                            CategoryId = catEntity.CategoryId,
                            AssignedDate = DateTime.UtcNow
                        });
                    }
                }
            }

            await _context.SaveChangesAsync();
            return MapToResponse(review);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var review = await _context.Reviews.FindAsync(id);
            if (review == null) return false;

            _context.Reviews.Remove(review);
            await _context.SaveChangesAsync();

            return true;
        }

        private static ReviewResponseDto MapToResponse(Review review)
        {
            var sent = review.SentimentAnalyses?.OrderByDescending(s => s.ProcessedDate).FirstOrDefault();
            var categories = review.ReviewCategoryAssignments?
                .Select(rca => rca.Category?.CategoryName)
                .Where(x => !string.IsNullOrEmpty(x))
                .Select(x => x!)
                .Distinct()
                .ToList() ?? new List<string>();

            return new ReviewResponseDto
            {
                ReviewId = review.ReviewId,
                BookingId = review.BookingId,
                UserId = review.UserId,
                UserName = review.User?.FullName,
                UserRole = review.User?.Role,
                HotelId = review.HotelId,
                Rating = review.Rating,
                Comment = review.Comment,
                Sentiment = sent?.Sentiment,
                ConfidenceScore = sent != null ? (double)sent.ConfidenceScore : null,
                PrimaryCategory = categories.FirstOrDefault() ?? "General",
                Categories = categories,
                ReviewDate = review.ReviewDate
            };
        }
    }
}
