using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class SentimentAnalysis
{
    public int SentimentId { get; set; }

    public int ReviewId { get; set; }

    public string Sentiment { get; set; } = null!;

    public decimal ConfidenceScore { get; set; }

    public DateTime ProcessedDate { get; set; }

    public virtual Review Review { get; set; } = null!;
}

