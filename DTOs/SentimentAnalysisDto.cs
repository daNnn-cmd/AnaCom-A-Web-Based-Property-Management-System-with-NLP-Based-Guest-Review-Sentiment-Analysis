using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreateSentimentAnalysisDto
    {
        [Required]
        public int ReviewId { get; set; } 

        [Required]
        [RegularExpression("^(Positive|Negative|Neutral)$",
            ErrorMessage = "Sentiment must be Positive, Negative, or Neutral.")]
        public string Sentiment { get; set; } = string.Empty;

        [Required]
        [Range(0.0, 1.0, ErrorMessage = "ConfidenceScore must be between 0 and 1.")]
        public decimal ConfidenceScore { get; set; }
    }

    // ── Response ─────────────────────────────────────────
    public class SentimentAnalysisResponseDto
    {
        public int SentimentId { get; set; } 
        public int ReviewId { get; set; } 
        public string Sentiment { get; set; } = string.Empty;
        public decimal ConfidenceScore { get; set; }
        public DateTime ProcessedDate { get; set; }
    }
}

