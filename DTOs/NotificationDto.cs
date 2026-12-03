namespace AnaComsystem.DTOs
{
    public class NotificationResponseDto
    {
        public int NotificationId { get; set; }
        public int RecipientUserId { get; set; }
        public int? ComplaintId { get; set; }
        public string NotificationType { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public bool IsRead { get; set; }
        public DateTime CreatedAt { get; set; }

        // Contextual metadata for hotel partner notification stream
        public int? HotelId { get; set; }
        public string? HotelName { get; set; }
        public string? RoomNumber { get; set; }
        public string? Category { get; set; }
        public string? Urgency { get; set; }
        public string? Status { get; set; }
        public string? GuestName { get; set; }
    }
}
