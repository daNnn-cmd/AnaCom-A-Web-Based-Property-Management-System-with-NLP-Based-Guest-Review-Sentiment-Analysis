using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreateRoomDto
    {
        [Required]
        public int RoomTypeId { get; set; } 

        [Required]
        [StringLength(50)]
        public string RoomNumber { get; set; } = string.Empty;

        public int? FloorNumber { get; set; }

        public string? ImageUrl { get; set; }

        [Required]
        [RegularExpression("^(Available|Reserved|Occupied|Maintenance|Cleaning)$",
            ErrorMessage = "Status must be Available, Reserved, Occupied, Maintenance, or Cleaning.")]
        public string Status { get; set; } = "Available";
    }

    // ── Update ───────────────────────────────────────────
    public class UpdateRoomDto
    {
        [Required]
        public int RoomTypeId { get; set; } 

        [Required]
        [StringLength(50)]
        public string RoomNumber { get; set; } = string.Empty;

        public int? FloorNumber { get; set; }

        public string? ImageUrl { get; set; }

        [Required]
        [RegularExpression("^(Available|Reserved|Occupied|Maintenance|Cleaning)$",
            ErrorMessage = "Status must be Available, Reserved, Occupied, Maintenance, or Cleaning.")]
        public string Status { get; set; } = string.Empty;
    }

    // ── Response ─────────────────────────────────────────
    public class RoomResponseDto
    {
        public int RoomId { get; set; } 
        public int RoomTypeId { get; set; } 
        public string RoomNumber { get; set; } = string.Empty;
        public int? FloorNumber { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? ImageUrl { get; set; }
        public string? Images { get; set; }
        public int? HotelId { get; set; }
        public string? TypeName { get; set; }
        public decimal? PricePerNight { get; set; }
        public int? Capacity { get; set; }
        public bool IsArchived { get; set; }
        public DateTime? ArchivedAt { get; set; }

        // Current active stay / reservation details
        public int? CurrentBookingId { get; set; }
        public string? OccupiedBy { get; set; }
        public string? GuestEmail { get; set; }
        public DateOnly? CheckInDate { get; set; }
        public DateOnly? CheckOutDate { get; set; }
        public string? BookingStatus { get; set; }
        public DateTime? ActualCheckInTime { get; set; }
        public DateTime? ActualCheckOutTime { get; set; }
    }

    // ── Availability for Property Details ────────────────
    public class RoomTypeAvailabilityDto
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
        public int AvailableRoomsCount { get; set; }
        public bool IsAvailable => AvailableRoomsCount > 0;
        public List<int> AvailableRoomIds { get; set; } = new();
    }
}
