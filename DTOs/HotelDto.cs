using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreateHotelDto
    {
        public int TenantId { get; set; } = 0;

        [Required]
        [StringLength(100)]
        public string HotelName { get; set; } = string.Empty;

        [Required]
        [RegularExpression("^(Hotel|Inn|Resort|Hostel)$",
            ErrorMessage = "HotelType must be Hotel, Inn, Resort, or Hostel.")]
        public string HotelType { get; set; } = "Hotel";

        [Required]
        [StringLength(100)]
        public string Address { get; set; } = string.Empty;

        [Required]
        [StringLength(50)]
        public string City { get; set; } = "Davao City";

        [StringLength(50)]
        public string Country { get; set; } = "Philippines";

        [StringLength(1000)]
        public string? Description { get; set; }

        public string? ImageUrl { get; set; }

        public string? Images { get; set; }

        public decimal? PricePerNight { get; set; }
    }

    // ── Update ───────────────────────────────────────────
    public class UpdateHotelDto
    {
        [Required]
        [StringLength(100)]
        public string HotelName { get; set; } = string.Empty;

        [Required]
        [RegularExpression("^(Hotel|Inn|Resort|Hostel)$",
            ErrorMessage = "HotelType must be Hotel, Inn, Resort, or Hostel.")]
        public string HotelType { get; set; } = string.Empty;

        [Required]
        [StringLength(100)]
        public string Address { get; set; } = string.Empty;

        [Required]
        [StringLength(50)]
        public string City { get; set; } = string.Empty;

        [StringLength(50)]
        public string Country { get; set; } = "Philippines";

        [StringLength(1000)]
        public string? Description { get; set; }

        public string? ImageUrl { get; set; }

        public string? Images { get; set; }

        public decimal? PricePerNight { get; set; }
    }

    // ── Response ─────────────────────────────────────────
    public class HotelResponseDto
    {
        public int HotelId { get; set; } 
        public int TenantId { get; set; } 
        public string HotelName { get; set; } = string.Empty;
        public string HotelType { get; set; } = string.Empty;
        public string Address { get; set; } = string.Empty;
        public string City { get; set; } = string.Empty;
        public string Country { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? ImageUrl { get; set; }
        public string? Images { get; set; }
        public decimal? PricePerNight { get; set; }
        public double Rating { get; set; }
        public int TotalReviews { get; set; }
        public bool IsArchived { get; set; }
        public DateTime? ArchivedAt { get; set; }
    }
}

