using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class NlpController : ControllerBase
    {
        private readonly IBertNlpService _bertNlpService;
        private readonly ITranslationService _translationService;

        public NlpController(IBertNlpService bertNlpService, ITranslationService translationService)
        {
            _bertNlpService = bertNlpService;
            _translationService = translationService;
        }

        [AllowAnonymous]
        [HttpPost("analyze")]
        public async Task<ActionResult<NlpAnalysisResultDto>> Analyze([FromBody] NlpAnalysisRequestDto request)
        {
            if (string.IsNullOrWhiteSpace(request.Text))
            {
                return BadRequest("Text to analyze cannot be empty.");
            }

            var result = await _bertNlpService.AnalyzeTextAsync(request.Text, request.SourceType, request.Language);
            return Ok(result);
        }

        [AllowAnonymous]
        [HttpPost("translate")]
        public async Task<ActionResult<TranslationResultDto>> Translate([FromBody] TranslationRequestDto request)
        {
            if (string.IsNullOrWhiteSpace(request.Text))
            {
                return BadRequest("Text to translate cannot be empty.");
            }

            var result = await _translationService.TranslateAsync(request.Text, request.TargetLanguage, request.SourceLanguage);
            return Ok(result);
        }

        [AllowAnonymous]
        [HttpPost("sentiment")]
        public ActionResult<BertSentimentResultDto> PredictSentiment([FromBody] string englishText)
        {
            var result = _bertNlpService.PredictSentiment(englishText);
            return Ok(result);
        }

        [AllowAnonymous]
        [HttpPost("categorize")]
        public ActionResult<BertCategoryResultDto> PredictCategory([FromBody] string englishText, [FromQuery] string sourceType = "Complaint")
        {
            var result = _bertNlpService.PredictCategory(englishText, sourceType);
            return Ok(result);
        }

        // POST: api/nlp/sanitize (Objective 1.3.2.1: Sanitization & offensive words removal)
        [AllowAnonymous]
        [HttpPost("sanitize")]
        public ActionResult<object> SanitizeText([FromBody] string text)
        {
            var (cleaned, removed) = _bertNlpService.RemoveOffensiveWords(text);
            return Ok(new
            {
                originalText = text,
                cleanedText = cleaned,
                hasOffensiveContent = removed.Count > 0,
                offensiveWords = removed
            });
        }

        // GET: api/nlp/evaluate (Objective 1.3.2.3: Evaluation of BERT-based NLP models)
        [AllowAnonymous]
        [HttpGet("evaluate")]
        public async Task<ActionResult<NlpEvaluationReportDto>> Evaluate()
        {
            var report = await _bertNlpService.EvaluateModelAsync();
            return Ok(report);
        }
    }
}
