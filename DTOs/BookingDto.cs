using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreateBookingDto
    {
        public int? UserId { get; set; }

        public int? RoomId { get; set; }

        public int? RoomTypeId { get; set; }

        [Required]
        public DateOnly CheckInDate { get; set; }

        [Required]
        public DateOnly CheckOutDate { get; set; }

        [Required]
        [Range(1, int.MaxValue, ErrorMessage = "Adults must be at least 1.")]
        public int Adults { get; set; } = 1;

        [Range(0, int.MaxValue)]
        public int Children { get; set; } = 0;

        [Required]
        [RegularExpression("^(Pending|Confirmed|CheckedIn|Completed|Cancelled)$",
            ErrorMessage = "Status must be Pending, Confirmed, CheckedIn, Completed, or Cancelled.")]
        public string Status { get; set; } = "Confirmed";

        // Guest info if guest is booking and creating account
        public string? GuestFirstName { get; set; }
        public string? GuestLastName { get; set; }
        public string? GuestEmail { get; set; }
        public string? GuestPhone { get; set; }
        public string? Password { get; set; }
        public bool CreateAccount { get; set; } = false;
        public string? PaymentMethod { get; set; }
    }

    // ── Public / Agoda Checkout Request ─────────────────
    public class PublicBookingDto
    {
        [Required]
        public int HotelId { get; set; }

        [Required]
        public int RoomTypeId { get; set; }

        public int? RoomId { get; set; }

        [Required]
        public DateOnly CheckInDate { get; set; }

        [Required]
        public DateOnly CheckOutDate { get; set; }

        [Range(1, 20)]
        public int Adults { get; set; } = 1;

        [Range(0, 20)]
        public int Children { get; set; } = 0;

        [Required]
        public string GuestFirstName { get; set; } = string.Empty;

        [Required]
        public string GuestLastName { get; set; } = string.Empty;

        [Required]
        [EmailAddress]
        public string GuestEmail { get; set; } = string.Empty;

        public string? GuestPhone { get; set; }

        public string? Password { get; set; }

        public bool CreateAccount { get; set; } = false;

        public string PaymentMethod { get; set; } = "PayAtHotel";
    }

    // ── Extend Stay ───────────────────────────────────────
    public class ExtendStayDto
    {
        [Required]
        public DateOnly NewCheckOutDate { get; set; }
    }

    // ── Early Checkout ────────────────────────────────────
    public class EarlyCheckoutDto
    {
        public DateTime? ActualCheckOutTime { get; set; }
        public string? Notes { get; set; }
    }

    // ── Update ───────────────────────────────────────────
    public class UpdateBookingDto
    {
        [Required]
        public DateOnly CheckInDate { get; set; }

        [Required]
        public DateOnly CheckOutDate { get; set; }

        [Required]
        [Range(1, int.MaxValue, ErrorMessage = "Adults must be at least 1.")]
        public int Adults { get; set; }

        [Range(0, int.MaxValue)]
        public int Children { get; set; }

        [Required]
        [RegularExpression("^(Pending|Confirmed|CheckedIn|Completed|Cancelled)$",
            ErrorMessage = "Status must be Pending, Confirmed, CheckedIn, Completed, or Cancelled.")]
        public string Status { get; set; } = string.Empty;

        public DateTime? ActualCheckInTime { get; set; }
        public DateTime? ActualCheckOutTime { get; set; }
    }

    // ── Response ─────────────────────────────────────────
    public class BookingResponseDto
    {
        public int BookingId { get; set; } 
        public int UserId { get; set; } 
        public int RoomId { get; set; } 
        public DateOnly CheckInDate { get; set; }
        public DateOnly CheckOutDate { get; set; }
        public int Adults { get; set; }
        public int Children { get; set; }
        public string Status { get; set; } = string.Empty;
        public DateTime BookingDate { get; set; }
        public DateTime? ActualCheckInTime { get; set; }
        public DateTime? ActualCheckOutTime { get; set; }

        // Enriched fields
        public string? HotelName { get; set; }
        public int? HotelId { get; set; }
        public string? RoomNumber { get; set; }
        public int? FloorNumber { get; set; }
        public string? RoomTypeName { get; set; }
        public int? Capacity { get; set; }
        public decimal? PricePerNight { get; set; }
        public string? GuestName { get; set; }
        public string? GuestEmail { get; set; }
        public string? GuestPhone { get; set; }
        public int Nights => Math.Max(1, CheckOutDate.DayNumber - CheckInDate.DayNumber);
        public decimal? TotalAmount => PricePerNight.HasValue ? PricePerNight.Value * Nights : null;

        // Payment fields
        public string? PaymentMethod { get; set; }
        public string? PaymentStatus { get; set; }
        public decimal? PaymentAmount { get; set; }
        public DateTime? PaymentDate { get; set; }

        // Auth token if guest account was registered during this booking
        public string? AuthToken { get; set; }
        public UserResponseDto? User { get; set; }
    }
}
