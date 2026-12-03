using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class RoomType
{
    public int RoomTypeId { get; set; }

    public int HotelId { get; set; }

    public string TypeName { get; set; } = null!;

    public string? Description { get; set; }

    public decimal PricePerNight { get; set; }

    public int Capacity { get; set; }

    public string? Amenities { get; set; }

    public string? ImageUrl { get; set; }

    public string? Images { get; set; }

    public bool IsArchived { get; set; }

    public DateTime? ArchivedAt { get; set; }

    public virtual Hotel Hotel { get; set; } = null!;

    public virtual ICollection<Room> Rooms { get; set; } = new List<Room>();
}

