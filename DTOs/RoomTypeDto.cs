using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreateRoomTypeDto
    {
        [Required]
        public int HotelId { get; set; } 

        [Required]
        [StringLength(50)]
        public string TypeName { get; set; } = string.Empty;

        [StringLength(255)]
        public string? Description { get; set; }

        [Required]
        [Range(0.01, double.MaxValue, ErrorMessage = "PricePerNight must be greater than 0.")]
        public decimal PricePerNight { get; set; }

        [Required]
        [Range(1, int.MaxValue, ErrorMessage = "Capacity must be at least 1.")]
        public int Capacity { get; set; }

        [StringLength(255)]
        public string? Amenities { get; set; }

        public string? ImageUrl { get; set; }

        public string? Images { get; set; }
    }

    // ── Update ───────────────────────────────────────────
    public class UpdateRoomTypeDto
    {
        [Required]
        [StringLength(50)]
        public string TypeName { get; set; } = string.Empty;

        [StringLength(255)]
        public string? Description { get; set; }

        [Required]
        [Range(0.01, double.MaxValue, ErrorMessage = "PricePerNight must be greater than 0.")]
        public decimal PricePerNight { get; set; }

        [Required]
        [Range(1, int.MaxValue, ErrorMessage = "Capacity must be at least 1.")]
        public int Capacity { get; set; }

        [StringLength(255)]
        public string? Amenities { get; set; }

        public string? ImageUrl { get; set; }

        public string? Images { get; set; }
    }

    // ── Response ─────────────────────────────────────────
    public class RoomTypeResponseDto
    {
        public int RoomTypeId { get; set; } 
        public int HotelId { get; set; } 
        public string TypeName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public decimal PricePerNight { get; set; }
        public int Capacity { get; set; }
        public string? Amenities { get; set; }
        public string? ImageUrl { get; set; }
        public string? Images { get; set; }
        public int TotalRooms { get; set; }
        public bool IsArchived { get; set; }
        public DateTime? ArchivedAt { get; set; }
    }
}

