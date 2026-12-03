namespace AnaComsystem.DTOs
{
    public class TranslationRequestDto
    {
        public string Text { get; set; } = string.Empty;
        public string TargetLanguage { get; set; } = "en";
        public string SourceLanguage { get; set; } = "auto";
    }

    public class TranslationResultDto
    {
        public string OriginalText { get; set; } = string.Empty;
        public string TranslatedText { get; set; } = string.Empty;
        public string DetectedLanguage { get; set; } = "en";
        public string Provider { get; set; } = "SmartMock";
        public bool WasTranslated { get; set; }
    }

    public class BertSentimentResultDto
    {
        public string Sentiment { get; set; } = "Neutral"; // Positive, Neutral, Negative
        public double ConfidenceScore { get; set; }
        public double PositiveScore { get; set; }
        public double NeutralScore { get; set; }
        public double NegativeScore { get; set; }
        public bool OffensiveWordsRemoved { get; set; } // Objective 1.3.2.1
        public List<string> RemovedWords { get; set; } = new(); // Objective 1.3.2.1
    }

    public class BertCategoryResultDto
    {
        public string Category { get; set; } = "General";
        public string PrimaryCategory { get; set; } = "General";
        public List<string> Categories { get; set; } = new();
        public double ConfidenceScore { get; set; }
        public Dictionary<string, double> CategoryScores { get; set; } = new();
    }

    public class NlpAnalysisRequestDto
    {
        public string Text { get; set; } = string.Empty;
        public string SourceType { get; set; } = "Complaint"; // Complaint or Review
        public string Language { get; set; } = "auto";
    }

    public class NlpAnalysisResultDto
    {
        public string OriginalText { get; set; } = string.Empty;
        public string CleanedText { get; set; } = string.Empty; // Text with offensive words removed/masked (Objective 1.3.2.1)
        public string TranslatedText { get; set; } = string.Empty;
        public string DetectedLanguage { get; set; } = "en";
        public bool Translated { get; set; }
        public bool HasOffensiveContent { get; set; } // Objective 1.3.2.1
        public List<string> FilteredOffensiveWords { get; set; } = new(); // Objective 1.3.2.1
        public BertSentimentResultDto Sentiment { get; set; } = new();
        public BertCategoryResultDto Categorization { get; set; } = new();
        public List<string> BertTokens { get; set; } = new();
        public DateTime ProcessedAt { get; set; } = DateTime.UtcNow;
    }

    public class DashboardMetricsDto
    {
        public int TotalComplaints { get; set; }
        public int PendingComplaints { get; set; }
        public int InProgressComplaints { get; set; }
        public int ResolvedComplaints { get; set; }
        public int HighUrgencyComplaints { get; set; }
        public int TotalReviews { get; set; }
        public double AverageRating { get; set; }
        public Dictionary<string, int> SentimentDistribution { get; set; } = new();
        public Dictionary<string, int> CategoryDistribution { get; set; } = new();
        public List<ComplaintSummaryDto> RecentComplaints { get; set; } = new();
        public List<ReviewSummaryDto> RecentReviews { get; set; } = new();
    }

    public class ComplaintSummaryDto
    {
        public int ComplaintId { get; set; }
        public int? HotelId { get; set; }
        public string HotelName { get; set; } = string.Empty;
        public string? GuestName { get; set; }
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string? TranslatedDescription { get; set; }
        public string? DetectedLanguage { get; set; }
        public string Status { get; set; } = "Pending";
        public string Urgency { get; set; } = "Medium";
        public string? PredictedCategory { get; set; }
        public string? PredictedSentiment { get; set; }
        public double? SentimentConfidence { get; set; }
        public DateTime CreatedDate { get; set; }
    }

    public class ReviewSummaryDto
    {
        public int ReviewId { get; set; }
        public int? HotelId { get; set; }
        public string HotelName { get; set; } = string.Empty;
        public string? GuestName { get; set; }
        public int Rating { get; set; }
        public string Comment { get; set; } = string.Empty;
        public string? TranslatedComment { get; set; }
        public string? DetectedLanguage { get; set; }
        public string? Sentiment { get; set; }
        public double? ConfidenceScore { get; set; }
        public DateTime ReviewDate { get; set; }
    }

    // ── Objectives Evaluation DTOs (Objective 1.3.2.3) ─────────────
    public class NlpEvaluationReportDto
    {
        public string Title { get; set; } = "AnaCom BERT-based NLP Evaluation & Validation Report";
        public DateTime EvaluationDate { get; set; } = DateTime.UtcNow;
        public int TotalEvaluationSamples { get; set; }
        public int ComplaintSamplesCount { get; set; }
        public int ReviewSamplesCount { get; set; }
        public SentimentEvaluationMetricsDto SentimentMetrics { get; set; } = new();
        public CategorizationEvaluationMetricsDto CategorizationMetrics { get; set; } = new();
        public PerformanceEvaluationMetricsDto PerformanceMetrics { get; set; } = new();
        public List<SampleEvaluationDetailDto> SampleEvaluations { get; set; } = new();
    }

    public class SentimentEvaluationMetricsDto
    {
        public double OverallAccuracy { get; set; }
        public double MacroPrecision { get; set; }
        public double MacroRecall { get; set; }
        public double MacroF1 { get; set; }
        public double WeightedF1 { get; set; }
        public int OffensiveWordsRemovedCount { get; set; } // Objective 1.3.2.1
        public Dictionary<string, ClassMetricDto> PerClassMetrics { get; set; } = new();
        public List<ConfusionMatrixRowDto> ConfusionMatrix { get; set; } = new();
    }

    public class ClassMetricDto
    {
        public double Precision { get; set; }
        public double Recall { get; set; }
        public double F1Score { get; set; }
        public int Support { get; set; }
    }

    public class ConfusionMatrixRowDto
    {
        public string ActualClass { get; set; } = string.Empty;
        public int PredictedPositive { get; set; }
        public int PredictedNeutral { get; set; }
        public int PredictedNegative { get; set; }
    }

    public class CategorizationEvaluationMetricsDto
    {
        public double SubsetAccuracy { get; set; } // Exact match ratio
        public double HammingLoss { get; set; }
        public double MicroF1 { get; set; }
        public double MacroF1 { get; set; }
        public Dictionary<string, ClassMetricDto> PerCategoryMetrics { get; set; } = new();
    }

    public class PerformanceEvaluationMetricsDto
    {
        public double AverageLatencyMs { get; set; }
        public double TotalExecutionTimeMs { get; set; }
        public string ModelArchitecture { get; set; } = "BERT Transformer + Softmax Semantic Classifier";
        public bool HasOnnxAcceleration { get; set; }
    }

    public class SampleEvaluationDetailDto
    {
        public int Id { get; set; }
        public string SourceType { get; set; } = "During-stay Feedback"; // "During-stay Feedback" or "Post-stay Review"
        public string FeedbackText { get; set; } = string.Empty;
        public string SanitizedText { get; set; } = string.Empty; // Objective 1.3.2.1: Sanitized text with offensive words removed
        public bool HasOffensiveWords { get; set; } // Objective 1.3.2.1
        public string ActualSentiment { get; set; } = string.Empty;
        public string PredictedSentiment { get; set; } = string.Empty;
        public bool SentimentCorrect { get; set; }
        public double SentimentConfidence { get; set; }
        public List<string> ActualCategories { get; set; } = new();
        public List<string> PredictedCategories { get; set; } = new();
        public bool CategorizationExactMatch { get; set; }
    }
}
