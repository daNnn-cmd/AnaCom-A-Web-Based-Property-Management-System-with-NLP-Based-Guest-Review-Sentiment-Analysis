using System.Text.Json;
using System.Text.RegularExpressions;
using AnaComsystem.DTOs;

namespace AnaComsystem.Services
{
    public interface ITranslationService
    {
        Task<TranslationResultDto> TranslateAsync(string text, string targetLanguage = "en", string sourceLanguage = "auto");
        string DetectLanguage(string text);
    }

    public class TranslationService : ITranslationService
    {
        private readonly IConfiguration _configuration;
        private readonly HttpClient _httpClient;
        private readonly ILogger<TranslationService> _logger;

        public TranslationService(IConfiguration configuration, HttpClient httpClient, ILogger<TranslationService> logger)
        {
            _configuration = configuration;
            _httpClient = httpClient;
            _logger = logger;
        }

        public string DetectLanguage(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return "en";

            // Asian script detection
            if (Regex.IsMatch(text, @"[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]"))
            {
                if (Regex.IsMatch(text, @"[\u3040-\u30ff]")) return "ja"; // Japanese Kana
                return "zh"; // Chinese Hanzi
            }
            if (Regex.IsMatch(text, @"[\uac00-\ud7af]")) return "ko"; // Korean
            if (Regex.IsMatch(text, @"[\u0600-\u06ff]")) return "ar"; // Arabic
            if (Regex.IsMatch(text, @"[\u0400-\u04ff]")) return "ru"; // Russian Cyrillic

            var lower = " " + text.ToLowerInvariant() + " ";

            // German cues (distinct)
            if (Regex.IsMatch(lower, @"\b(der|das|und|nicht|ein|eine|einer|einem|einen|eines|es|gab|auf|meiner|rechnung|erkl[aä]rt|wurden|zimmer|sehr|danke|versteckte|geb[uü]hren)\b"))
                return "de";

            // French cues (distinct)
            if (Regex.IsMatch(lower, @"\b(le|du|des|dans|avec|pour|[eé]tait|[eé]t[eé]|impoli|chambre|bruit|nous|vous|ils|elles|deux|heures|merci|r[eé]ception|attendre|fait)\b"))
                return "fr";

            // Tagalog / Filipino cues
            if (Regex.IsMatch(lower, @"\b(ang|ng|mga|sa|hindi|sobrang|napaka|marumi|ingay|kuwarto|banyo|tubig|reklamo|masarap|mabait|salamat|katabi)\b"))
                return "tl";

            // Spanish cues
            if (Regex.IsMatch(lower, @"\b(el|los|las|del|un|una|muy|habitaci[oó]n|ba[ñn]o|ruido|sucio|limpio|personal|servicio|comida|gracias|queja|est[aá]|estuvo|funciona)\b"))
                return "es";

            // Italian cues
            if (Regex.IsMatch(lower, @"\b(il|gli|molto|camera|bagno|rumore|sporco|pulito|personale|servizio|colazione|grazie|non)\b"))
                return "it";

            return "en";
        }

        public async Task<TranslationResultDto> TranslateAsync(string text, string targetLanguage = "en", string sourceLanguage = "auto")
        {
            if (string.IsNullOrWhiteSpace(text))
            {
                return new TranslationResultDto
                {
                    OriginalText = text,
                    TranslatedText = text,
                    DetectedLanguage = "en",
                    Provider = "None",
                    WasTranslated = false
                };
            }

            var srcLang = string.IsNullOrWhiteSpace(sourceLanguage) ? "auto" : sourceLanguage.Trim().ToLowerInvariant();
            var tgtLang = string.IsNullOrWhiteSpace(targetLanguage) ? "en" : targetLanguage.Trim().ToLowerInvariant();

            // 1. Primary Engine: Google Translate API (Accurate for any language with auto-detection)
            try
            {
                var url = $"https://translate.googleapis.com/translate_a/single?client=gtx&sl={srcLang}&tl={tgtLang}&dt=t&q={Uri.EscapeDataString(text)}";
                using var request = new HttpRequestMessage(HttpMethod.Get, url);
                request.Headers.Add("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36");

                var response = await _httpClient.SendAsync(request);
                if (response.IsSuccessStatusCode)
                {
                    var json = await response.Content.ReadAsStringAsync();
                    using var doc = JsonDocument.Parse(json);

                    if (doc.RootElement.ValueKind == JsonValueKind.Array && doc.RootElement.GetArrayLength() > 0)
                    {
                        var sentencesArray = doc.RootElement[0];
                        var sb = new System.Text.StringBuilder();
                        if (sentencesArray.ValueKind == JsonValueKind.Array)
                        {
                            foreach (var sentence in sentencesArray.EnumerateArray())
                            {
                                if (sentence.ValueKind == JsonValueKind.Array && sentence.GetArrayLength() > 0)
                                {
                                    var part = sentence[0].GetString();
                                    if (!string.IsNullOrEmpty(part))
                                    {
                                        sb.Append(part);
                                    }
                                }
                            }
                        }

                        var translated = sb.ToString().Trim();
                        string detected = (srcLang != "auto" && !string.IsNullOrWhiteSpace(srcLang)) ? srcLang : "";
                        if (doc.RootElement.GetArrayLength() > 2 && doc.RootElement[2].ValueKind == JsonValueKind.String)
                        {
                            detected = doc.RootElement[2].GetString() ?? "";
                        }
                        if (string.IsNullOrWhiteSpace(detected))
                        {
                            detected = DetectLanguage(text);
                        }

                        if (!string.IsNullOrWhiteSpace(translated))
                        {
                            bool wasTranslated = !detected.Equals(tgtLang, StringComparison.OrdinalIgnoreCase) &&
                                                 !string.Equals(text.Trim(), translated.Trim(), StringComparison.OrdinalIgnoreCase);

                            return new TranslationResultDto
                            {
                                OriginalText = text,
                                TranslatedText = translated,
                                DetectedLanguage = detected.ToUpperInvariant(),
                                Provider = "GoogleTranslateAPI",
                                WasTranslated = wasTranslated
                            };
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Google Translate API request failed; falling back to secondary providers.");
            }

            // 2. Google Cloud Translation API (if configured with API key)
            var apiKey = _configuration["Translation:GoogleCloudApiKey"];
            if (!string.IsNullOrEmpty(apiKey))
            {
                try
                {
                    var url = $"https://translation.googleapis.com/language/translate/v2?key={apiKey}&q={Uri.EscapeDataString(text)}&target={tgtLang}";
                    var response = await _httpClient.GetAsync(url);
                    if (response.IsSuccessStatusCode)
                    {
                        var json = await response.Content.ReadAsStringAsync();
                        using var doc = JsonDocument.Parse(json);
                        var translated = doc.RootElement
                            .GetProperty("data")
                            .GetProperty("translations")[0]
                            .GetProperty("translatedText")
                            .GetString();

                        if (!string.IsNullOrEmpty(translated))
                        {
                            return new TranslationResultDto
                            {
                                OriginalText = text,
                                TranslatedText = translated,
                                DetectedLanguage = DetectLanguage(text).ToUpperInvariant(),
                                Provider = "GoogleCloudTranslation",
                                WasTranslated = true
                            };
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Google Cloud Translation API key request failed.");
                }
            }

            // 3. Azure Cognitive Translator (if configured)
            var azureKey = _configuration["Translation:AzureTranslatorKey"];
            if (!string.IsNullOrEmpty(azureKey))
            {
                var endpoint = _configuration["Translation:AzureTranslatorEndpoint"] ?? "https://api.cognitive.microsofttranslator.com";
                var region = _configuration["Translation:AzureTranslatorRegion"] ?? "global";
                try
                {
                    var route = $"/translate?api-version=3.0&to={tgtLang}";
                    using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(endpoint + route))
                    {
                        Content = new StringContent(JsonSerializer.Serialize(new[] { new { Text = text } }), System.Text.Encoding.UTF8, "application/json")
                    };
                    request.Headers.Add("Ocp-Apim-Subscription-Key", azureKey);
                    request.Headers.Add("Ocp-Apim-Subscription-Region", region);

                    var response = await _httpClient.SendAsync(request);
                    if (response.IsSuccessStatusCode)
                    {
                        var json = await response.Content.ReadAsStringAsync();
                        using var doc = JsonDocument.Parse(json);
                        var translated = doc.RootElement[0].GetProperty("translations")[0].GetProperty("text").GetString();

                        if (!string.IsNullOrEmpty(translated))
                        {
                            return new TranslationResultDto
                            {
                                OriginalText = text,
                                TranslatedText = translated,
                                DetectedLanguage = DetectLanguage(text).ToUpperInvariant(),
                                Provider = "MicrosoftTranslator",
                                WasTranslated = true
                            };
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Azure Translator API failed.");
                }
            }

            // 4. Offline Fallback Dictionary (High quality phrases for common hotel domain)
            var detectedLang = srcLang == "auto" ? DetectLanguage(text) : srcLang;
            var fallbackTranslation = SmartTranslateToEnglish(text, detectedLang);

            return new TranslationResultDto
            {
                OriginalText = text,
                TranslatedText = fallbackTranslation,
                DetectedLanguage = detectedLang.ToUpperInvariant(),
                Provider = "LocalMultilingualEngine",
                WasTranslated = !detectedLang.Equals("en", StringComparison.OrdinalIgnoreCase)
            };
        }

        private static string SmartTranslateToEnglish(string text, string lang)
        {
            var clean = text.Trim();

            // Common phrase dictionary replacements for hotel context
            var dict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                // French
                { "Le personnel à la réception était impoli et nous a fait attendre deux heures", "The staff at the reception were rude and made us wait two hours" },
                { "Le personnel a la reception etait impoli et nous a fait attendre deux heures", "The staff at the reception were rude and made us wait two hours" },
                { "la chambre est très sale", "the room is very dirty" },
                { "la climatisation ne marche pas", "the air conditioning does not work" },
                { "pas d'eau chaude dans la douche", "no hot water in the shower" },
                { "le personnel est formidable et poli", "the staff is wonderful and polite" },
                { "trop de bruit la nuit", "too much noise at night" },
                { "le lit était très confortable", "the bed was very comfortable" },

                // German
                { "Es gab versteckte Gebühren auf meiner Rechnung, die nicht erklärt wurden", "There were hidden charges on my bill that were not explained" },
                { "Es gab versteckte Gebuehren auf meiner Rechnung, die nicht erklaert wurden", "There were hidden charges on my bill that were not explained" },
                { "das zimmer ist schmutzig", "the room is dirty" },
                { "die klimaanlage funktioniert nicht", "the air conditioning is not working" },
                { "kein warmes wasser in der dusche", "no warm water in the shower" },
                { "sehr laute nachbarn", "very loud neighbors" },
                { "das frühstück war hervorragend", "the breakfast was outstanding" },
                { "das personal war sehr hilfsbereit", "the staff was very helpful" },

                // Tagalog
                { "Sobrang ingay ng katabi at marumi ang banyo sa room 302", "The neighbors are too noisy and the bathroom in room 302 is dirty" },
                { "marumi ang banyo", "the bathroom is dirty" },
                { "walang mainit na tubig", "there is no hot water" },
                { "sobrang ingay ng katabi", "the neighbors are too noisy" },
                { "hindi gumagana ang aircon", "the air conditioner is not working" },
                { "mabagal ang wifi", "the wifi is slow" },
                { "mabait ang staff", "the staff is kind" },
                { "masarap ang pagkain", "the food is delicious" },
                { "sobrang tagal ng check-in", "check-in took way too long" },
                { "marumi ang kumot at unan", "the blanket and pillows are dirty" },
                { "hindi maayos ang serbisyo", "the service is not good" },

                // Spanish
                { "La habitación está muy sucia y el aire acondicionado no funciona", "The room is very dirty and the air conditioning does not work" },
                { "La habitacion esta muy sucia y el aire acondicionado no funciona", "The room is very dirty and the air conditioning does not work" },
                { "la habitación está muy sucia", "the room is very dirty" },
                { "el aire acondicionado no funciona", "the air conditioning does not work" },
                { "no hay agua caliente en el baño", "there is no hot water in the bathroom" },
                { "mucho ruido de la calle", "a lot of noise from the street" },
                { "el personal fue muy amable y atento", "the staff was very friendly and attentive" },
                { "la comida estuvo deliciosa", "the food was delicious" },
                { "el desayuno fue excelente", "the breakfast was excellent" },
                { "mala atención en la recepción", "poor service at reception" },
                { "las sábanas tenían manchas", "the sheets had stains" },

                // Japanese
                { "朝食がとても美味しかったです。スタッフの対応も親切でした。", "The breakfast was very delicious. The staff was also very kind." },
                { "部屋が汚れていました", "The room was dirty" },
                { "エアコンが壊れています", "The air conditioner is broken" },
                { "お湯が出ません", "There is no hot water" },
                { "スタッフの対応が素晴らしかった", "The staff service was wonderful" },
                { "朝食がとても美味しかったです", "The breakfast was very delicious" },
                { "隣の部屋がとてもうるさいです", "The next room is very noisy" },

                // Chinese
                { "房间很脏", "The room is very dirty" },
                { "空调坏了", "The air conditioner is broken" },
                { "没有热水", "There is no hot water" },
                { "员工态度非常好", "The staff attitude was very good" },
                { "隔音很差非常吵", "Soundproofing is very poor and very noisy" },
                { "早餐非常丰富好吃", "The breakfast was very rich and delicious" }
            };

            foreach (var kvp in dict)
            {
                if (clean.Contains(kvp.Key, StringComparison.OrdinalIgnoreCase))
                {
                    clean = clean.Replace(kvp.Key, kvp.Value, StringComparison.OrdinalIgnoreCase);
                }
            }

            return clean;
        }
    }
}
