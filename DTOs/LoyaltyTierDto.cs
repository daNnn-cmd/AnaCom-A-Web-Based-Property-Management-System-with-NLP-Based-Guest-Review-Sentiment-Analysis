using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreateLoyaltyTierDto
    {
        [Required]
        [StringLength(50)]
        public string TierName { get; set; } = string.Empty;

        [Required]
        [Range(0, int.MaxValue)]
        public int MinPoints { get; set; }

        [Required]
        [Range(0, 100, ErrorMessage = "DiscountPercent must be between 0 and 100.")]
        public decimal DiscountPercent { get; set; }
    }

    // ── Update ───────────────────────────────────────────
    public class UpdateLoyaltyTierDto
    {
        [Required]
        [StringLength(50)]
        public string TierName { get; set; } = string.Empty;

        [Required]
        [Range(0, int.MaxValue)]
        public int MinPoints { get; set; }

        [Required]
        [Range(0, 100, ErrorMessage = "DiscountPercent must be between 0 and 100.")]
        public decimal DiscountPercent { get; set; }
    }

    // ── Response ─────────────────────────────────────────
    public class LoyaltyTierResponseDto
    {
        public int TierId { get; set; } 
        public string TierName { get; set; } = string.Empty;
        public int MinPoints { get; set; }
        public decimal DiscountPercent { get; set; }
    }
}

