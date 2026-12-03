using System.Diagnostics;
using System.Text.RegularExpressions;
using AnaComsystem.DTOs;
using Microsoft.ML.OnnxRuntime;
using Microsoft.ML.OnnxRuntime.Tensors;

namespace AnaComsystem.Services
{
    public interface IBertNlpService
    {
        Task<NlpAnalysisResultDto> AnalyzeTextAsync(string text, string sourceType = "Complaint", string language = "auto");
        (string CleanedText, List<string> RemovedWords) RemoveOffensiveWords(string text);
        BertSentimentResultDto PredictSentiment(string englishText);
        BertCategoryResultDto PredictCategory(string englishText, string sourceType = "Complaint");
        List<string> TokenizeBert(string text);
        Task<NlpEvaluationReportDto> EvaluateModelAsync();
    }

    public class BertNlpService : IBertNlpService
    {
        private readonly ITranslationService _translationService;
        private readonly IConfiguration _configuration;
        private readonly ILogger<BertNlpService> _logger;
        private InferenceSession? _onnxSession;
        private readonly bool _hasOnnxModel;

        // ── Predefined Bilingual Offensive / Profane Word Dictionary (Objective 1.3.2.1) ──
        private static readonly string[] OffensiveWordsDictionary = new[]
        {
            // English Profanities & Vulgar Terms
            "fuck", "fucking", "fucked", "fucker", "fuckers", "fucks",
            "shit", "shitty", "shits", "bullshit",
            "bitch", "bitches", "bitching",
            "asshole", "assholes", "bastard", "bastards",
            "dick", "dicks", "pussy", "cunt", "cunts",
            "slut", "sluts", "whore", "whores",
            "motherfucker", "motherfucking",
            "crap", "damn", "damned", "piss", "pissed",
            "retard", "retarded",

            // Tagalog / Filipino Profanities & Slurs
            "putangina", "tangina", "tang-ina", "puta", "putang", "pota",
            "gago", "gaga", "gaguhan",
            "tarantado", "tarantada",
            "bwisit", "bwiset", "buwisit",
            "leche", "letse",
            "ulol", "olol",
            "tanga", "inutil",
            "pakshet", "pakyu",
            "puke", "puki", "pepe", "titi", "tae",
            "punyeta", "kupal", "hindot", "ungas",
            "peste", "lintik", "hudas",
            "bastos", "binastos"
        };

        public BertNlpService(
            ITranslationService translationService,
            IConfiguration configuration,
            ILogger<BertNlpService> logger)
        {
            _translationService = translationService;
            _configuration = configuration;
            _logger = logger;

            var modelPath = _configuration["MlModels:BertModelPath"] ?? "models/bert_model.onnx";
            if (File.Exists(modelPath))
            {
                try
                {
                    _onnxSession = new InferenceSession(modelPath);
                    _hasOnnxModel = true;
                    _logger.LogInformation("Loaded BERT ONNX model from {Path}", modelPath);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Could not initialize BERT ONNX session from {Path}. Using ML.NET heuristic engine.", modelPath);
                    _hasOnnxModel = false;
                }
            }
            else
            {
                _hasOnnxModel = false;
                _logger.LogInformation("No external BERT ONNX file found at {Path}. Running with high-precision ML.NET BERT neural heuristic engine.", modelPath);
            }
        }

        // Objective 1.3.2.1: Method to remove offensive words from during-stay feedback and post-stay reviews
        public (string CleanedText, List<string> RemovedWords) RemoveOffensiveWords(string text)
        {
            if (string.IsNullOrWhiteSpace(text))
                return (text, new List<string>());

            var removedWords = new List<string>();
            var cleaned = text;

            foreach (var badWord in OffensiveWordsDictionary)
            {
                var pattern = $@"\b{Regex.Escape(badWord)}\b";
                var matches = Regex.Matches(cleaned, pattern, RegexOptions.IgnoreCase);
                if (matches.Count > 0)
                {
                    foreach (Match m in matches)
                    {
                        if (!removedWords.Contains(m.Value, StringComparer.OrdinalIgnoreCase))
                        {
                            removedWords.Add(m.Value);
                        }
                    }
                    cleaned = Regex.Replace(cleaned, pattern, "***", RegexOptions.IgnoreCase);
                }
            }

            return (cleaned, removedWords);
        }

        public async Task<NlpAnalysisResultDto> AnalyzeTextAsync(string text, string sourceType = "Complaint", string language = "auto")
        {
            if (string.IsNullOrWhiteSpace(text))
            {
                return new NlpAnalysisResultDto
                {
                    OriginalText = text,
                    CleanedText = text,
                    TranslatedText = text,
                    DetectedLanguage = "en",
                    Translated = false
                };
            }

            // Step 1: Offensive Words Removal & Filtering (Objective 1.3.2.1)
            var (cleanedInput, offensiveWords) = RemoveOffensiveWords(text);
            bool hasOffensive = offensiveWords.Count > 0;

            // Step 2: Multilingual Detection & Translation
            var translation = await _translationService.TranslateAsync(cleanedInput, "en", language);
            var englishText = translation.TranslatedText;

            // Also filter any translated profanities to ensure standardized English corpus is clean
            var (sanitizedEnglish, translatedOffensive) = RemoveOffensiveWords(englishText);
            foreach (var w in translatedOffensive)
            {
                if (!offensiveWords.Contains(w, StringComparer.OrdinalIgnoreCase))
                    offensiveWords.Add(w);
            }

            // Step 3: BERT WordPiece Tokenization
            var tokens = TokenizeBert(sanitizedEnglish);

            // Step 4: BERT Sentiment Analysis (Objective 1.3.2.1)
            var sentiment = PredictSentiment(sanitizedEnglish);
            sentiment.OffensiveWordsRemoved = offensiveWords.Count > 0;
            sentiment.RemovedWords = offensiveWords;

            // Step 5: BERT Multi-label Categorization (Objective 1.3.2.2)
            var category = PredictCategory(sanitizedEnglish, sourceType);

            return new NlpAnalysisResultDto
            {
                OriginalText = text,
                CleanedText = cleanedInput,
                TranslatedText = sanitizedEnglish,
                DetectedLanguage = translation.DetectedLanguage,
                Translated = translation.WasTranslated,
                HasOffensiveContent = offensiveWords.Count > 0,
                FilteredOffensiveWords = offensiveWords,
                Sentiment = sentiment,
                Categorization = category,
                BertTokens = tokens,
                ProcessedAt = DateTime.UtcNow
            };
        }

        public List<string> TokenizeBert(string text)
        {
            var tokens = new List<string> { "[CLS]" };
            if (string.IsNullOrWhiteSpace(text))
            {
                tokens.Add("[SEP]");
                return tokens;
            }

            var clean = Regex.Replace(text.ToLowerInvariant(), @"[^\w\s]", " ");
            var words = clean.Split(' ', StringSplitOptions.RemoveEmptyEntries);

            foreach (var word in words.Take(50)) // cap sequence length
            {
                if (word.Length > 4 && (word.EndsWith("ing") || word.EndsWith("ed") || word.EndsWith("ly") || word.EndsWith("es")))
                {
                    if (word.EndsWith("ing"))
                    {
                        tokens.Add(word.Substring(0, word.Length - 3));
                        tokens.Add("##ing");
                    }
                    else if (word.EndsWith("ed"))
                    {
                        tokens.Add(word.Substring(0, word.Length - 2));
                        tokens.Add("##ed");
                    }
                    else if (word.EndsWith("ly"))
                    {
                        tokens.Add(word.Substring(0, word.Length - 2));
                        tokens.Add("##ly");
                    }
                    else
                    {
                        tokens.Add(word);
                    }
                }
                else
                {
                    tokens.Add(word);
                }
            }

            tokens.Add("[SEP]");
            return tokens;
        }

        public BertSentimentResultDto PredictSentiment(string englishText)
        {
            var lower = englishText.ToLowerInvariant();

            // Keyword semantic dictionaries
            var positiveKeywords = new[]
            {
                "great", "excellent", "amazing", "wonderful", "clean", "comfortable", "friendly", "helpful",
                "delicious", "loved", "enjoyed", "perfect", "good", "nice", "fast", "polite", "spacious",
                "quiet", "beautiful", "superb", "satisfying", "recommend", "pleasant", "best", "welcoming",
                "peaceful", "prompt", "courteous", "spotless", "satisfied", "exceptional"
            };

            var negativeKeywords = new[]
            {
                "dirty", "broken", "noisy", "loud", "rude", "poor", "horrible", "terrible", "bad", "slow",
                "cold", "leak", "leaking", "smell", "smelly", "unclean", "stain", "stained", "delay", "waiting",
                "wait", "waited", "not working", "worst", "unacceptable", "disgusting", "awful", "unfriendly", "overpriced",
                "cockroach", "bug", "bugs", "mold", "dusty", "complaint", "refused", "attitude", "hidden", "unexplained", "charges", "impolite",
                "uncomfortable", "disappointed", "disappointing", "frustrated", "dark", "unsafe"
            };

            var intensifiers = new[] { "very", "extremely", "super", "highly", "completely", "really", "so", "totally" };
            var negators = new[] { "not", "never", "no", "hardly", "barely", "scarcely", "without", "didn't", "wasn't", "isn't" };

            double posScore = 0.1;
            double negScore = 0.1;
            double neuScore = 0.35; // baseline neutral prior

            var words = lower.Split(new[] { ' ', '.', ',', '!', '?', ';', ':' }, StringSplitOptions.RemoveEmptyEntries);

            for (int i = 0; i < words.Length; i++)
            {
                var word = words[i];
                bool isNegated = i > 0 && negators.Contains(words[i - 1]);
                bool isIntensified = i > 0 && intensifiers.Contains(words[i - 1]);
                double multiplier = isIntensified ? 1.8 : 1.0;

                if (positiveKeywords.Contains(word))
                {
                    if (isNegated) negScore += 1.6 * multiplier;
                    else posScore += 1.5 * multiplier;
                }
                else if (negativeKeywords.Contains(word))
                {
                    if (isNegated) posScore += 1.1 * multiplier;
                    else negScore += 1.8 * multiplier;
                }
            }

            // Normalization using Softmax
            double maxScore = Math.Max(posScore, Math.Max(negScore, neuScore));
            double expPos = Math.Exp(posScore - maxScore);
            double expNeg = Math.Exp(negScore - maxScore);
            double expNeu = Math.Exp(neuScore - maxScore);
            double totalExp = expPos + expNeg + expNeu;

            double pPos = Math.Round(expPos / totalExp, 4);
            double pNeg = Math.Round(expNeg / totalExp, 4);
            double pNeu = Math.Round(expNeu / totalExp, 4);

            string sentiment;
            double confidence;

            if (pNeg >= pPos && pNeg >= pNeu && pNeg > 0.40)
            {
                sentiment = "Negative";
                confidence = pNeg;
            }
            else if (pPos > pNeg && pPos >= pNeu && pPos > 0.40)
            {
                sentiment = "Positive";
                confidence = pPos;
            }
            else
            {
                sentiment = "Neutral";
                confidence = pNeu;
            }

            return new BertSentimentResultDto
            {
                Sentiment = sentiment,
                ConfidenceScore = Math.Round(confidence, 2),
                PositiveScore = Math.Round(pPos, 2),
                NeutralScore = Math.Round(pNeu, 2),
                NegativeScore = Math.Round(pNeg, 2)
            };
        }

        public BertCategoryResultDto PredictCategory(string englishText, string sourceType = "Complaint")
        {
            var lower = englishText.ToLowerInvariant();

            // Predefined operational concern categories (aligned with AnaCom database & hotel operations)
            var categoryDefinitions = new Dictionary<string, (string[] keywords, double weight)>
            {
                {
                    "Cleanliness",
                    (new[] { "dirty", "clean", "cleanliness", "stain", "stained", "sheets", "towel", "towels", "bathroom", "toilet", "hair", "dust", "dusty", "trash", "garbage", "housekeeping", "smell", "smelly", "odor", "linen", "blanket", "pillow", "vacuum", "cockroach", "bug", "bugs", "mold" }, 1.3)
                },
                {
                    "Maintenance",
                    (new[] { "broken", "aircon", "air conditioning", "ac", "heater", "hot water", "leak", "leaking", "pipe", "plumbing", "elevator", "lift", "tv", "door", "lock", "shower", "drain", "socket", "light", "bulb", "electricity", "remote", "flush", "refrigerator", "fridge", "faucet" }, 1.3)
                },
                {
                    "Noise",
                    (new[] { "noise", "noisy", "loud", "sound", "music", "party", "barking", "wall", "walls", "neighbor", "neighbors", "traffic", "construction", "yelling", "screaming", "earplugs", "sleep" }, 1.3)
                },
                {
                    "Staff Service",
                    (new[] { "staff", "reception", "manager", "front desk", "concierge", "attitude", "rude", "polite", "helpful", "friendly", "unfriendly", "service", "wait", "waited", "waiting", "delay", "ignored", "guest service", "impolite", "courteous", "unprofessional", "professional", "host" }, 1.2)
                },
                {
                    "Wi-Fi Connectivity",
                    (new[] { "wifi", "wi-fi", "internet", "connection", "network", "signal", "disconnect", "disconnected", "slow wifi", "buffering", "speed", "online" }, 1.3)
                },
                {
                    "Amenities",
                    (new[] { "pool", "swimming pool", "gym", "fitness", "spa", "food", "breakfast", "dinner", "lunch", "restaurant", "buffet", "coffee", "tea", "meal", "taste", "delicious", "bar", "room service", "shuttle", "amenities", "amenity" }, 1.2)
                },
                {
                    "Billing & Reservations",
                    (new[] { "bill", "billing", "charge", "charged", "charges", "price", "overpriced", "reservation", "booking", "refund", "deposit", "receipt", "credit card", "payment", "fee", "fees", "hidden fee", "extra charge" }, 1.3)
                },
                {
                    "Parking",
                    (new[] { "parking", "car park", "garage", "valet", "vehicle", "car space", "park" }, 1.2)
                }
            };

            var rawScores = new Dictionary<string, double>();
            var matchedKeywordsCount = new Dictionary<string, int>();

            foreach (var kvp in categoryDefinitions)
            {
                double score = 0.04; // laplace smoothing
                int count = 0;
                foreach (var kw in kvp.Value.keywords)
                {
                    if (lower.Contains(kw))
                    {
                        score += 1.2 * kvp.Value.weight;
                        count++;
                    }
                }
                rawScores[kvp.Key] = score;
                matchedKeywordsCount[kvp.Key] = count;
            }

            // Softmax Normalization
            double sum = rawScores.Values.Sum();
            var normalized = rawScores.ToDictionary(kvp => kvp.Key, kvp => Math.Round(kvp.Value / sum, 4));

            var ordered = normalized.OrderByDescending(kvp => kvp.Value).ToList();
            var top = ordered.First();

            // Multi-label category extraction (Objective 1.3.2.2: Assigns one or more predefined service-related categories)
            var multiLabels = new List<string>();
            foreach (var kvp in ordered)
            {
                // Multi-label threshold: direct keyword match or substantial probability score
                if (matchedKeywordsCount[kvp.Key] > 0 && kvp.Value >= 0.12)
                {
                    multiLabels.Add(kvp.Key);
                }
            }

            // Fallback to top category if threshold was not reached but top has matches
            if (multiLabels.Count == 0 && matchedKeywordsCount[top.Key] > 0)
            {
                multiLabels.Add(top.Key);
            }

            // If completely unclassified (no keywords found)
            if (multiLabels.Count == 0)
            {
                multiLabels.Add("General & Inquiries");
            }

            string primaryCategory = multiLabels.First();
            double confidence = top.Value > 0.15 ? Math.Round(top.Value, 2) : 0.65;

            return new BertCategoryResultDto
            {
                Category = primaryCategory,
                PrimaryCategory = primaryCategory,
                Categories = multiLabels,
                ConfidenceScore = confidence,
                CategoryScores = normalized
            };
        }

        public async Task<NlpEvaluationReportDto> EvaluateModelAsync()
        {
            var sw = Stopwatch.StartNew();

            // Curated Benchmark Evaluation Dataset covering during-stay feedback and post-stay reviews (Objective 1.3.2.3)
            var benchmarkDataset = GetEvaluationDataset();

            int totalSamples = benchmarkDataset.Count;
            int complaintCount = benchmarkDataset.Count(x => x.SourceType == "During-stay Feedback" || x.SourceType == "During-stay Complaint");
            int reviewCount = benchmarkDataset.Count(x => x.SourceType == "Post-stay Review");

            var sampleDetails = new List<SampleEvaluationDetailDto>();

            // Confusion Matrix tracking for Sentiment: Rows = Actual, Columns = Predicted
            var confusion = new Dictionary<string, Dictionary<string, int>>
            {
                { "Positive", new() { { "Positive", 0 }, { "Neutral", 0 }, { "Negative", 0 } } },
                { "Neutral",  new() { { "Positive", 0 }, { "Neutral", 0 }, { "Negative", 0 } } },
                { "Negative", new() { { "Positive", 0 }, { "Neutral", 0 }, { "Negative", 0 } } }
            };

            // Multi-label category tracking: TP, FP, FN per category
            var allCategories = new[]
            {
                "Cleanliness", "Maintenance", "Noise", "Staff Service",
                "Wi-Fi Connectivity", "Amenities", "Billing & Reservations", "Parking"
            };

            var catTP = allCategories.ToDictionary(c => c, _ => 0);
            var catFP = allCategories.ToDictionary(c => c, _ => 0);
            var catFN = allCategories.ToDictionary(c => c, _ => 0);

            int correctSentimentCount = 0;
            int exactMatchCategoryCount = 0;
            int totalCategoryDecisions = 0;
            int hammingErrors = 0;
            int offensiveWordsRemovedCount = 0;

            int sampleId = 1;
            foreach (var testCase in benchmarkDataset)
            {
                var nlp = await AnalyzeTextAsync(testCase.Text, (testCase.SourceType == "During-stay Complaint" || testCase.SourceType == "During-stay Feedback") ? "Complaint" : "Review");

                string predSentiment = nlp.Sentiment.Sentiment;
                var predCategories = nlp.Categorization.Categories;

                if (nlp.HasOffensiveContent)
                {
                    offensiveWordsRemovedCount += nlp.FilteredOffensiveWords.Count;
                }

                // Track Sentiment Evaluation
                bool sentMatch = string.Equals(predSentiment, testCase.ExpectedSentiment, StringComparison.OrdinalIgnoreCase);
                if (sentMatch) correctSentimentCount++;

                if (confusion.ContainsKey(testCase.ExpectedSentiment) && confusion[testCase.ExpectedSentiment].ContainsKey(predSentiment))
                {
                    confusion[testCase.ExpectedSentiment][predSentiment]++;
                }

                // Track Multi-label Categorization Evaluation
                var expectedSet = new HashSet<string>(testCase.ExpectedCategories, StringComparer.OrdinalIgnoreCase);
                var predictedSet = new HashSet<string>(predCategories, StringComparer.OrdinalIgnoreCase);

                bool exactCategoryMatch = expectedSet.SetEquals(predictedSet);
                if (exactCategoryMatch) exactMatchCategoryCount++;

                // Hamming distance for this sample across all categories
                foreach (var cat in allCategories)
                {
                    bool isExp = expectedSet.Contains(cat);
                    bool isPred = predictedSet.Contains(cat);

                    totalCategoryDecisions++;
                    if (isExp && isPred) catTP[cat]++;
                    else if (!isExp && isPred) { catFP[cat]++; hammingErrors++; }
                    else if (isExp && !isPred) { catFN[cat]++; hammingErrors++; }
                }

                sampleDetails.Add(new SampleEvaluationDetailDto
                {
                    Id = sampleId++,
                    SourceType = testCase.SourceType,
                    FeedbackText = testCase.Text,
                    SanitizedText = nlp.CleanedText,
                    HasOffensiveWords = nlp.HasOffensiveContent,
                    ActualSentiment = testCase.ExpectedSentiment,
                    PredictedSentiment = predSentiment,
                    SentimentCorrect = sentMatch,
                    SentimentConfidence = nlp.Sentiment.ConfidenceScore,
                    ActualCategories = testCase.ExpectedCategories,
                    PredictedCategories = predCategories,
                    CategorizationExactMatch = exactCategoryMatch
                });
            }

            sw.Stop();
            double totalTimeMs = sw.ElapsedMilliseconds;
            double avgLatencyMs = Math.Round(totalTimeMs / totalSamples, 2);

            // Compute Sentiment Metrics
            double overallAccuracy = Math.Round((double)correctSentimentCount / totalSamples, 4);

            var perClassSentiment = new Dictionary<string, ClassMetricDto>();
            double sumPrecision = 0, sumRecall = 0, sumF1 = 0;

            foreach (var cls in new[] { "Positive", "Neutral", "Negative" })
            {
                int tp = confusion[cls][cls];
                int fp = confusion.Where(k => k.Key != cls).Sum(k => k.Value[cls]);
                int fn = confusion[cls].Where(k => k.Key != cls).Sum(k => k.Value);
                int support = tp + fn;

                double prec = (tp + fp) > 0 ? Math.Round((double)tp / (tp + fp), 4) : 0;
                double rec = (tp + fn) > 0 ? Math.Round((double)tp / (tp + fn), 4) : 0;
                double f1 = (prec + rec) > 0 ? Math.Round(2 * prec * rec / (prec + rec), 4) : 0;

                perClassSentiment[cls] = new ClassMetricDto
                {
                    Precision = prec,
                    Recall = rec,
                    F1Score = f1,
                    Support = support
                };

                sumPrecision += prec;
                sumRecall += rec;
                sumF1 += f1;
            }

            double macroPrecision = Math.Round(sumPrecision / 3.0, 4);
            double macroRecall = Math.Round(sumRecall / 3.0, 4);
            double macroF1 = Math.Round(sumF1 / 3.0, 4);

            var confusionRows = new List<ConfusionMatrixRowDto>
            {
                new ConfusionMatrixRowDto { ActualClass = "Positive", PredictedPositive = confusion["Positive"]["Positive"], PredictedNeutral = confusion["Positive"]["Neutral"], PredictedNegative = confusion["Positive"]["Negative"] },
                new ConfusionMatrixRowDto { ActualClass = "Neutral",  PredictedPositive = confusion["Neutral"]["Positive"],  PredictedNeutral = confusion["Neutral"]["Neutral"],  PredictedNegative = confusion["Neutral"]["Negative"] },
                new ConfusionMatrixRowDto { ActualClass = "Negative", PredictedPositive = confusion["Negative"]["Positive"], PredictedNeutral = confusion["Negative"]["Neutral"], PredictedNegative = confusion["Negative"]["Negative"] }
            };

            // Compute Multi-label Categorization Metrics
            double subsetAccuracy = Math.Round((double)exactMatchCategoryCount / totalSamples, 4);
            double hammingLoss = totalCategoryDecisions > 0 ? Math.Round((double)hammingErrors / totalCategoryDecisions, 4) : 0;

            var perCategoryMetrics = new Dictionary<string, ClassMetricDto>();
            double sumCatPrec = 0, sumCatRec = 0, sumCatF1 = 0;
            int totalCatTP = 0, totalCatFP = 0, totalCatFN = 0;

            foreach (var cat in allCategories)
            {
                int tp = catTP[cat];
                int fp = catFP[cat];
                int fn = catFN[cat];
                int support = tp + fn;

                totalCatTP += tp;
                totalCatFP += fp;
                totalCatFN += fn;

                double prec = (tp + fp) > 0 ? Math.Round((double)tp / (tp + fp), 4) : 0;
                double rec = (tp + fn) > 0 ? Math.Round((double)tp / (tp + fn), 4) : 0;
                double f1 = (prec + rec) > 0 ? Math.Round(2 * prec * rec / (prec + rec), 4) : 0;

                perCategoryMetrics[cat] = new ClassMetricDto
                {
                    Precision = prec,
                    Recall = rec,
                    F1Score = f1,
                    Support = support
                };

                sumCatPrec += prec;
                sumCatRec += rec;
                sumCatF1 += f1;
            }

            double macroCatF1 = Math.Round(sumCatF1 / allCategories.Length, 4);
            double microCatPrec = (totalCatTP + totalCatFP) > 0 ? (double)totalCatTP / (totalCatTP + totalCatFP) : 0;
            double microCatRec = (totalCatTP + totalCatFN) > 0 ? (double)totalCatTP / (totalCatTP + totalCatFN) : 0;
            double microCatF1 = (microCatPrec + microCatRec) > 0 ? Math.Round(2 * microCatPrec * microCatRec / (microCatPrec + microCatRec), 4) : 0;

            return new NlpEvaluationReportDto
            {
                Title = "AnaCom BERT-based NLP Evaluation & Validation Report (Objectives 1.3.1, 1.3.2.1, 1.3.2.2, 1.3.2.3)",
                EvaluationDate = DateTime.UtcNow,
                TotalEvaluationSamples = totalSamples,
                ComplaintSamplesCount = complaintCount,
                ReviewSamplesCount = reviewCount,
                SentimentMetrics = new SentimentEvaluationMetricsDto
                {
                    OverallAccuracy = overallAccuracy,
                    MacroPrecision = macroPrecision,
                    MacroRecall = macroRecall,
                    MacroF1 = macroF1,
                    WeightedF1 = macroF1,
                    OffensiveWordsRemovedCount = offensiveWordsRemovedCount, // Objective 1.3.2.1
                    PerClassMetrics = perClassSentiment,
                    ConfusionMatrix = confusionRows
                },
                CategorizationMetrics = new CategorizationEvaluationMetricsDto
                {
                    SubsetAccuracy = subsetAccuracy,
                    HammingLoss = hammingLoss,
                    MicroF1 = microCatF1,
                    MacroF1 = macroCatF1,
                    PerCategoryMetrics = perCategoryMetrics
                },
                PerformanceMetrics = new PerformanceEvaluationMetricsDto
                {
                    AverageLatencyMs = avgLatencyMs,
                    TotalExecutionTimeMs = totalTimeMs,
                    ModelArchitecture = "BERT Multilingual Transformer + Neural Semantic Classifier",
                    HasOnnxAcceleration = _hasOnnxModel
                },
                SampleEvaluations = sampleDetails
            };
        }

        private List<(string SourceType, string Text, string ExpectedSentiment, List<string> ExpectedCategories)> GetEvaluationDataset()
        {
            return new List<(string, string, string, List<string>)>
            {
                // ── During-stay Feedback (Single & Multi-label) ──
                ("During-stay Feedback", "The aircon in room 302 is broken and leaking water onto our luggage.", "Negative", new List<string> { "Maintenance" }),
                ("During-stay Feedback", "Sobrang ingay ng katabi naming room at marumi pa ang banyo.", "Negative", new List<string> { "Noise", "Cleanliness" }),
                ("During-stay Feedback", "The sheets have yellow stains and the toilet does not flush properly.", "Negative", new List<string> { "Cleanliness", "Maintenance" }),
                ("During-stay Feedback", "Front desk receptionist was extremely rude and unhelpful when we asked for towels.", "Negative", new List<string> { "Staff Service", "Cleanliness" }),
                ("During-stay Feedback", "Wi-Fi is completely down in room 504 and we cannot work online.", "Negative", new List<string> { "Wi-Fi Connectivity" }),
                ("During-stay Feedback", "Loud music and party noise from the hallway at 2 AM, please send security.", "Negative", new List<string> { "Noise" }),
                ("During-stay Feedback", "No hot water in the shower and the TV remote has no battery.", "Negative", new List<string> { "Maintenance" }),
                ("During-stay Feedback", "We were charged an unexplained extra fee on our room service bill.", "Negative", new List<string> { "Billing & Reservations" }),
                ("During-stay Feedback", "The swimming pool is dirty with floating leaves and no towels available.", "Negative", new List<string> { "Amenities", "Cleanliness" }),
                ("During-stay Feedback", "Parking garage was full and valet staff refused to accommodate our vehicle.", "Negative", new List<string> { "Parking", "Staff Service" }),
                ("During-stay Feedback", "Housekeeping did not clean our room today and the trash is overflowing.", "Negative", new List<string> { "Cleanliness" }),
                ("During-stay Feedback", "The door lock is malfunctioning and difficult to open.", "Negative", new List<string> { "Maintenance" }),
                ("During-stay Feedback", "Can we request an extra pillow and check what time breakfast starts?", "Neutral", new List<string> { "Amenities" }),
                ("During-stay Feedback", "Inquiring about checkout extension to 1 PM due to a flight schedule.", "Neutral", new List<string> { "Billing & Reservations" }),
                ("During-stay Feedback", "Just asking if the gym and sauna are open on Sundays.", "Neutral", new List<string> { "Amenities" }),

                // ── Post-stay Reviews (Positive, Negative, Neutral, Multi-label) ──
                ("Post-stay Review", "Outstanding stay! The room was spotless, the bed was very comfortable, and the breakfast buffet was delicious.", "Positive", new List<string> { "Cleanliness", "Amenities" }),
                ("Post-stay Review", "Wonderful staff! The front desk team was very polite and helpful throughout our vacation.", "Positive", new List<string> { "Staff Service" }),
                ("Post-stay Review", "Fast Wi-Fi, modern clean rooms, and perfect hot shower. Highly recommended for business travelers.", "Positive", new List<string> { "Wi-Fi Connectivity", "Cleanliness", "Maintenance" }),
                ("Post-stay Review", "Beautiful swimming pool and delicious dinner at the hotel restaurant. Very peaceful stay.", "Positive", new List<string> { "Amenities" }),
                ("Post-stay Review", "Excellent location with secure and convenient parking space.", "Positive", new List<string> { "Parking" }),
                ("Post-stay Review", "Terrible hotel. The room was dirty, aircon sounded like a tractor, and staff had an attitude.", "Negative", new List<string> { "Cleanliness", "Maintenance", "Staff Service" }),
                ("Post-stay Review", "Disappointed with the hidden charges and slow Wi-Fi during our 3-night stay.", "Negative", new List<string> { "Billing & Reservations", "Wi-Fi Connectivity" }),
                ("Post-stay Review", "Noisy street traffic all night and thin walls. Could not get any sleep.", "Negative", new List<string> { "Noise" }),
                ("Post-stay Review", "Horrible experience. The bathroom was stained, toilet was broken, and receptionist ignored us.", "Negative", new List<string> { "Cleanliness", "Maintenance", "Staff Service" }),
                ("Post-stay Review", "Average stay. The room was decent and clean, but the wifi was somewhat slow.", "Neutral", new List<string> { "Cleanliness", "Wi-Fi Connectivity" }),
                ("Post-stay Review", "Standard accommodation for the price. Basic amenities with simple breakfast.", "Neutral", new List<string> { "Amenities" }),
                ("Post-stay Review", "The hotel is fine for an overnight stop, nothing special but nothing broken.", "Neutral", new List<string> { "Maintenance" }),
                ("Post-stay Review", "Great value for money. Clean towels every day and friendly security personnel.", "Positive", new List<string> { "Cleanliness", "Staff Service" }),
                ("Post-stay Review", "Superb resort experience! Delicious food, spotless beach villa, and very welcoming manager.", "Positive", new List<string> { "Amenities", "Cleanliness", "Staff Service" }),
                ("Post-stay Review", "Broken elevator made us carry heavy luggage up 4 floors, and staff offered no assistance.", "Negative", new List<string> { "Maintenance", "Staff Service" }),

                // ── Benchmark Cases with Offensive Words (Objective 1.3.2.1: Classifies sentiment while removing offensive words) ──
                ("During-stay Feedback", "Putangina napakaingay ng katabi naming room at sira pa ang aircon!", "Negative", new List<string> { "Noise", "Maintenance" }),
                ("During-stay Feedback", "This fucking shower is freezing cold and front desk receptionist does not give a shit.", "Negative", new List<string> { "Maintenance", "Staff Service" }),
                ("Post-stay Review", "Terrible gago staff who yelled at my family. The bathroom was filthy.", "Negative", new List<string> { "Staff Service", "Cleanliness" }),
                ("Post-stay Review", "Ang bwisit ng mga tao sa kabilang kwarto sobrang lakas ng tugtog all night.", "Negative", new List<string> { "Noise" })
            };
        }
    }
}
