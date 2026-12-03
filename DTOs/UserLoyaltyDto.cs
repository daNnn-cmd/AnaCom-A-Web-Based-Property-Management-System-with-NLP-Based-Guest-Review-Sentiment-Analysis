using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreateUserLoyaltyDto
    {
        [Required]
        public int UserId { get; set; } 

        [Required]
        public int TierId { get; set; } 

        [Range(0, int.MaxValue)]
        public int Points { get; set; } = 0;
    }

    // ── Update ───────────────────────────────────────────
    public class UpdateUserLoyaltyDto
    {
        [Required]
        public int TierId { get; set; } 

        [Range(0, int.MaxValue)]
        public int Points { get; set; }
    }

    // ── Response ─────────────────────────────────────────
    public class UserLoyaltyResponseDto
    {
        public int LoyaltyId { get; set; } 
        public int UserId { get; set; } 
        public int TierId { get; set; } 
        public int Points { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string TierName { get; set; } = string.Empty;
        public decimal DiscountPercent { get; set; }
        public int MinPoints { get; set; }
    }
}

