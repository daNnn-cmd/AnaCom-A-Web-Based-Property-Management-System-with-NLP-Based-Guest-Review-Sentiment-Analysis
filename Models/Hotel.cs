using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class Hotel
{
    public int HotelId { get; set; }

    public int TenantId { get; set; }

    public string HotelName { get; set; } = null!;

    public string HotelType { get; set; } = null!;

    public string Address { get; set; } = null!;

    public string City { get; set; } = null!;

    public string Country { get; set; } = null!;

    public string? Description { get; set; }

    public string? ImageUrl { get; set; }

    public string? Images { get; set; }

    public decimal? PricePerNight { get; set; }

    public bool IsArchived { get; set; } = false;

    public DateTime? ArchivedAt { get; set; }

    public virtual ICollection<Complaint> Complaints { get; set; } = new List<Complaint>();

    public virtual ICollection<Review> Reviews { get; set; } = new List<Review>();

    public virtual ICollection<RoomType> RoomTypes { get; set; } = new List<RoomType>();

    public virtual Tenant Tenant { get; set; } = null!;
}

