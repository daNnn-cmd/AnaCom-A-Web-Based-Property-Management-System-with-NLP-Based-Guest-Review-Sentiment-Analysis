using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreateTenantDto
    {
        [Required]
        [StringLength(100)]
        public string TenantName { get; set; } = string.Empty;

        [Required]
        [StringLength(100)]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;

        [StringLength(50)]
        public string? Phone { get; set; }

        [Required]
        [StringLength(100)]
        public string Address { get; set; } = string.Empty;

        [Required]
        [RegularExpression("^(Active|Inactive|Suspended)$",
            ErrorMessage = "Status must be Active, Inactive, or Suspended.")]
        public string Status { get; set; } = "Active";
    }

    // ── Update ───────────────────────────────────────────
    public class UpdateTenantDto
    {
        [Required]
        [StringLength(100)]
        public string TenantName { get; set; } = string.Empty;

        [Required]
        [StringLength(100)]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;

        [StringLength(50)]
        public string? Phone { get; set; }

        [Required]
        [StringLength(100)]
        public string Address { get; set; } = string.Empty;

        [Required]
        [RegularExpression("^(Active|Inactive|Suspended)$",
            ErrorMessage = "Status must be Active, Inactive, or Suspended.")]
        public string Status { get; set; } = string.Empty;
    }

    // ── Response ─────────────────────────────────────────
    public class TenantResponseDto
    {
        public int TenantId { get; set; } 
        public string TenantName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string? Phone { get; set; }
        public string Address { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
    }
}

