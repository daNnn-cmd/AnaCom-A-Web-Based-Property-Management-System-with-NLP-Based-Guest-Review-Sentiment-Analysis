using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class SentimentAnalysisController : ControllerBase
    {
        private readonly ISentimentAnalysisService _sentimentService;

        public SentimentAnalysisController(ISentimentAnalysisService sentimentService)
        {
            _sentimentService = sentimentService;
        }

        // GET: api/sentimentanalysis
        [HttpGet]
        public async Task<ActionResult<IEnumerable<SentimentAnalysisResponseDto>>> GetAll()
        {
            var sentiments = await _sentimentService.GetAllAsync();
            return Ok(sentiments);
        }

        // GET: api/sentimentanalysis/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<SentimentAnalysisResponseDto>> GetById(int id)
        {
            var sentiment = await _sentimentService.GetByIdAsync(id);
            if (sentiment == null) return NotFound();
            return Ok(sentiment);
        }

        // POST: api/sentimentanalysis
        [HttpPost]
        public async Task<ActionResult<SentimentAnalysisResponseDto>> Create([FromBody] CreateSentimentAnalysisDto dto)
        {
            var sentiment = await _sentimentService.CreateAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = sentiment.SentimentId }, sentiment);
        }

        // DELETE: api/sentimentanalysis/{id}
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var result = await _sentimentService.DeleteAsync(id);
            if (!result) return NotFound();
            return NoContent();
        }
    }
}

