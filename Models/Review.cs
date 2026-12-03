using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class Review
{
    public int ReviewId { get; set; }

    public int? BookingId { get; set; }

    public int UserId { get; set; }

    public int HotelId { get; set; }

    public int Rating { get; set; }

    public string Comment { get; set; } = null!;

    public DateTime ReviewDate { get; set; }

    public virtual Booking? Booking { get; set; }

    public virtual Hotel Hotel { get; set; } = null!;

    public virtual ICollection<ReviewCategoryAssignment> ReviewCategoryAssignments { get; set; } = new List<ReviewCategoryAssignment>();

    public virtual ICollection<SentimentAnalysis> SentimentAnalyses { get; set; } = new List<SentimentAnalysis>();

    public virtual User User { get; set; } = null!;
}

