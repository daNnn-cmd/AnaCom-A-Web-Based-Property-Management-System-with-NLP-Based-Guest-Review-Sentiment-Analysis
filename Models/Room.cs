using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class Room
{
    public int RoomId { get; set; }

    public int RoomTypeId { get; set; }

    public string RoomNumber { get; set; } = null!;

    public int? FloorNumber { get; set; }

    public string Status { get; set; } = null!;

    public string? ImageUrl { get; set; }

    public bool IsArchived { get; set; }

    public DateTime? ArchivedAt { get; set; }

    public virtual ICollection<Booking> Bookings { get; set; } = new List<Booking>();

    public virtual ICollection<Complaint> Complaints { get; set; } = new List<Complaint>();

    public virtual RoomType RoomType { get; set; } = null!;
}

