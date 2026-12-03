using AnaComsystem.DTOs;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class TenantsController : ControllerBase
    {
        private readonly ITenantService _tenantService;

        public TenantsController(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        // GET: api/tenants
        [HttpGet]
        public async Task<ActionResult<IEnumerable<TenantResponseDto>>> GetAll()
        {
            var tenants = await _tenantService.GetAllAsync();
            return Ok(tenants);
        }

        // GET: api/tenants/{id}
        [HttpGet("{id}")]
        public async Task<ActionResult<TenantResponseDto>> GetById(int id)
        {
            var tenant = await _tenantService.GetByIdAsync(id);
            if (tenant == null) return NotFound();
            return Ok(tenant);
        }

        // POST: api/tenants
        [HttpPost]
        public async Task<ActionResult<TenantResponseDto>> Create([FromBody] CreateTenantDto dto)
        {
            var tenant = await _tenantService.CreateAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = tenant.TenantId }, tenant);
        }

        // PUT: api/tenants/{id}
        [HttpPut("{id}")]
        public async Task<ActionResult<TenantResponseDto>> Update(int id, [FromBody] UpdateTenantDto dto)
        {
            var tenant = await _tenantService.UpdateAsync(id, dto);
            if (tenant == null) return NotFound();
            return Ok(tenant);
        }

        // DELETE: api/tenants/{id}
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var result = await _tenantService.DeleteAsync(id);
            if (!result) return NotFound();
            return NoContent();
        }
    }
}

