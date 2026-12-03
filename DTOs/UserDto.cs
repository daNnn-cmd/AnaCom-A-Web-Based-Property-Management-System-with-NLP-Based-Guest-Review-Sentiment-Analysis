using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreateUserDto
    {
        [Required]
        public int TenantId { get; set; } 

        [Required]
        [StringLength(100)]
        public string FullName { get; set; } = string.Empty;

        [Required]
        [StringLength(100)]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;

        [Required]
        [StringLength(100)]
        public string PasswordHash { get; set; } = string.Empty;

        [Required]
        [RegularExpression("^(Admin|Partner|Manager|Staff|Guest|User)$",
            ErrorMessage = "Role must be Admin, Partner, Manager, Staff, Guest, or User.")]
        public string Role { get; set; } = string.Empty;
    }

    // ── Update ───────────────────────────────────────────
    public class UpdateUserDto
    {
        [Required]
        [StringLength(100)]
        public string FullName { get; set; } = string.Empty;

        [Required]
        [StringLength(100)]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;

        [Required]
        [RegularExpression("^(Admin|Partner|Manager|Staff|Guest|User)$",
            ErrorMessage = "Role must be Admin, Partner, Manager, Staff, Guest, or User.")]
        public string Role { get; set; } = string.Empty;
    }

    // ── Response ─────────────────────────────────────────
    public class UserResponseDto
    {
        public int UserId { get; set; } 
        public int TenantId { get; set; } 
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public bool IsArchived { get; set; }
        public DateTime? ArchivedAt { get; set; }
        public string? Token { get; set; }
        public string? Gender { get; set; }
        public DateTime? DateOfBirth { get; set; }
        public string? Address { get; set; }
        public string? Phone { get; set; }
        public string? ProfilePictureUrl { get; set; }
        public bool TwoFactorEnabled { get; set; }
        public bool RequiresTwoFactor { get; set; }  // set to true during login when 2FA is pending
        public string? TempToken { get; set; }        // short-lived token used only during 2FA verification step
    }

    // ── Update Profile (All fields strictly optional) ─────
    public class UpdateProfileDto
    {
        [StringLength(100)]
        public string? FullName { get; set; }

        [StringLength(50)]
        public string? Gender { get; set; }

        public DateTime? DateOfBirth { get; set; }

        [StringLength(500)]
        public string? Address { get; set; }

        [StringLength(50)]
        public string? Phone { get; set; }

        public string? ProfilePictureUrl { get; set; }

        public string? CurrentPassword { get; set; }

        public string? NewPassword { get; set; }
    }

    // ── Google Login ──────────────────────────────────────
    public class GoogleLoginDto
    {
        [Required]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;

        public string? FullName { get; set; }

        public string? GoogleId { get; set; }

        public string? ProfilePictureUrl { get; set; }

        public string? Credential { get; set; }
    }
}

