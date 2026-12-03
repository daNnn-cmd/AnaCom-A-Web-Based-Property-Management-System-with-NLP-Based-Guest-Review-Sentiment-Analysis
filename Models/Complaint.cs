using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class Complaint
{
    public int ComplaintId { get; set; }

    public int BookingId { get; set; }

    public int UserId { get; set; }

    public int HotelId { get; set; }

    public int? RoomId { get; set; }

    public string Category { get; set; } = null!;

    public string Description { get; set; } = null!;

    public string Urgency { get; set; } = null!;

    public string? PhotoPath { get; set; }

    public string Status { get; set; } = null!;

    public DateTime ComplaintDate { get; set; }

    public DateTime? ResolvedDate { get; set; }

    public virtual Booking Booking { get; set; } = null!;

    public virtual ICollection<ComplaintCategoryAssignment> ComplaintCategoryAssignments { get; set; } = new List<ComplaintCategoryAssignment>();

    public virtual ICollection<ComplaintSentimentAnalysis> ComplaintSentimentAnalyses { get; set; } = new List<ComplaintSentimentAnalysis>();

    public virtual Hotel Hotel { get; set; } = null!;

    public virtual ICollection<Notification> Notifications { get; set; } = new List<Notification>();

    public virtual Room? Room { get; set; }

    public virtual User User { get; set; } = null!;
}

