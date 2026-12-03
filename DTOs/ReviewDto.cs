using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreateReviewDto
    {
        public int? BookingId { get; set; } 

        public int UserId { get; set; } 

        [Required]
        public int HotelId { get; set; } 

        [Required]
        [Range(1, 5, ErrorMessage = "Rating must be between 1 and 5.")]
        public int Rating { get; set; }

        [Required]
        [StringLength(1000)]
        public string Comment { get; set; } = string.Empty;

        public string? Language { get; set; } = "auto";
    }

    // ── Update ───────────────────────────────────────────
    public class UpdateReviewDto
    {
        [Required]
        [Range(1, 5, ErrorMessage = "Rating must be between 1 and 5.")]
        public int Rating { get; set; }

        [Required]
        [StringLength(1000)]
        public string Comment { get; set; } = string.Empty;
    }

    // ── Response ─────────────────────────────────────────
    public class ReviewResponseDto
    {
        public int ReviewId { get; set; } 
        public int? BookingId { get; set; } 
        public int UserId { get; set; } 
        public string? UserName { get; set; }
        public string? UserRole { get; set; }
        public int HotelId { get; set; } 
        public int Rating { get; set; }
        public string Comment { get; set; } = string.Empty;
        public string? TranslatedComment { get; set; }
        public string? DetectedLanguage { get; set; }
        public string? Sentiment { get; set; }
        public double? ConfidenceScore { get; set; }
        public string? PrimaryCategory { get; set; }
        public List<string> Categories { get; set; } = new();
        public DateTime ReviewDate { get; set; }
    }
}

