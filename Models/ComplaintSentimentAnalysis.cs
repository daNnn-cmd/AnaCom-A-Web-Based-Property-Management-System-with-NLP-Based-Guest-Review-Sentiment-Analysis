using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class ComplaintSentimentAnalysis
{
    public int ComplaintSentimentId { get; set; }

    public int ComplaintId { get; set; }

    public string Sentiment { get; set; } = null!;

    public decimal ConfidenceScore { get; set; }

    public DateTime ProcessedDate { get; set; }

    public virtual Complaint Complaint { get; set; } = null!;
}

