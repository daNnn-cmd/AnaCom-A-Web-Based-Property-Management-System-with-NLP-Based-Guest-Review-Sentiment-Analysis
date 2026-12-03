using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    public class CreateComplaintDto
    {
        public int BookingId { get; set; }
        public int UserId { get; set; }
        public int HotelId { get; set; }
        public int? RoomId { get; set; }
        public string Category { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string Urgency { get; set; } = string.Empty;
        public string? PhotoPath { get; set; }
        public string? Language { get; set; } = "auto";
    }

    public class ComplaintResponseDto
    {
        public int ComplaintId { get; set; }
        public int BookingId { get; set; }
        public int UserId { get; set; }
        public int HotelId { get; set; }
        public int? RoomId { get; set; }
        public string Category { get; set; } = string.Empty;
        public List<string> Categories { get; set; } = new();
        public string Description { get; set; } = string.Empty;
        public string? TranslatedDescription { get; set; }
        public string? DetectedLanguage { get; set; }
        public string Urgency { get; set; } = string.Empty;
        public string? PhotoPath { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? Sentiment { get; set; }
        public double? SentimentConfidence { get; set; }
        public DateTime ComplaintDate { get; set; }
        public DateTime? ResolvedDate { get; set; }
        public string? HotelName { get; set; }
        public string? RoomNumber { get; set; }
        public string? GuestName { get; set; }
        public string? ResolutionNotes { get; set; }
    }

    public class UpdateComplaintStatusDto
    {
        public string Status { get; set; } = "In Progress"; // Pending, In Progress, Resolved
        public string? ResolutionNotes { get; set; }
    }
}

