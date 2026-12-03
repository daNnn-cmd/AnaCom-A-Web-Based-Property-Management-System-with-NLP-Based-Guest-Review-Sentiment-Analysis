using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class Booking
{
    public int BookingId { get; set; }

    public int UserId { get; set; }

    public int RoomId { get; set; }

    public DateOnly CheckInDate { get; set; }

    public DateOnly CheckOutDate { get; set; }

    public int Adults { get; set; }

    public int Children { get; set; }

    public string Status { get; set; } = null!;

    public DateTime BookingDate { get; set; }

    public DateTime? ActualCheckInTime { get; set; }

    public DateTime? ActualCheckOutTime { get; set; }

    public virtual ICollection<Complaint> Complaints { get; set; } = new List<Complaint>();

    public virtual ICollection<Payment> Payments { get; set; } = new List<Payment>();

    public virtual ICollection<Review> Reviews { get; set; } = new List<Review>();

    public virtual Room Room { get; set; } = null!;

    public virtual User User { get; set; } = null!;
}

