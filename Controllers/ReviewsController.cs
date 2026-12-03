using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ReviewsController : ControllerBase
    {
        private readonly IReviewService _reviewService;
        private readonly IAuditLogService _auditLogService;

        public ReviewsController(IReviewService reviewService, IAuditLogService auditLogService)
        {
            _reviewService = reviewService;
            _auditLogService = auditLogService;
        }

        // GET: api/reviews
        [AllowAnonymous]
        [HttpGet]
        public async Task<ActionResult<IEnumerable<ReviewResponseDto>>> GetAll()
        {
            var reviews = await _reviewService.GetAllAsync();
            return Ok(reviews);
        }

        // GET: api/reviews/{id}
        [AllowAnonymous]
        [HttpGet("{id}")]
        public async Task<ActionResult<ReviewResponseDto>> GetById(int id)
        {
            var review = await _reviewService.GetByIdAsync(id);
            if (review == null) return NotFound();
            return Ok(review);
        }

        // POST: api/reviews
        [HttpPost]
        public async Task<ActionResult<ReviewResponseDto>> Create([FromBody] CreateReviewDto dto)
        {
            if (dto.UserId <= 0)
            {
                var userIdClaim = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
                if (int.TryParse(userIdClaim, out var parsedUid))
                {
                    dto.UserId = parsedUid;
                }
                else
                {
                    dto.UserId = 1;
                }
            }

            try
            {
                var review = await _reviewService.CreateAsync(dto);
                var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
                var userEmail = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? $"Guest #{dto.UserId}";
                var userRole = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? "Guest";
                await _auditLogService.LogActionAsync(dto.UserId, userEmail, userRole, "Submit Review", $"Submitted {dto.Rating}-star review for Hotel #{dto.HotelId}", ip);
                return CreatedAtAction(nameof(GetById), new { id = review.ReviewId }, review);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

        // PUT: api/reviews/{id}
        [HttpPut("{id}")]
        public async Task<ActionResult<ReviewResponseDto>> Update(int id, [FromBody] UpdateReviewDto dto)
        {
            var review = await _reviewService.UpdateAsync(id, dto);
            if (review == null) return NotFound();
            return Ok(review);
        }

        // DELETE: api/reviews/{id}
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var result = await _reviewService.DeleteAsync(id);
            if (!result) return NotFound();
            return NoContent();
        }
    }
}

