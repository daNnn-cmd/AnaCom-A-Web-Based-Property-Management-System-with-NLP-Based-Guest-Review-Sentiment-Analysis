using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using AnaComsystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace AnaComsystem.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly IConfiguration _configuration;
        private readonly IAuditLogService _auditLogService;
        private readonly IWebHostEnvironment _environment;

        public AuthController(ApplicationDbContext context, IConfiguration configuration, IAuditLogService auditLogService, IWebHostEnvironment environment)
        {
            _context = context;
            _configuration = configuration;
            _auditLogService = auditLogService;
            _environment = environment;
        }

        // POST: api/auth/register
        [AllowAnonymous]
        [HttpPost("register")]
        public async Task<ActionResult<UserResponseDto>> Register([FromBody] RegisterDto dto)
        {
            if (dto.Password != dto.ConfirmPassword)
                return BadRequest(new { error = "Passwords do not match." });

            // Check if email already exists
            var existingUser = await _context.Users.FirstOrDefaultAsync(u => u.Email == dto.Email);
            if (existingUser != null)
                return Conflict(new { error = "An account with this email already exists." });

            // Hash the password
            var passwordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);

            var user = new User
            {
                TenantId = 1, // System-level tenant for guests
                FullName = dto.FullName,
                Email = dto.Email,
                PasswordHash = passwordHash,
                Role = "Guest",
                CreatedAt = DateTime.UtcNow
            };

            _context.Users.Add(user);
            await _context.SaveChangesAsync();

            var token = GenerateJwtToken(user);

            return CreatedAtAction(nameof(GetMe), new { id = user.UserId }, new UserResponseDto
            {
                UserId = user.UserId,
                TenantId = user.TenantId,
                FullName = user.FullName,
                Email = user.Email,
                Role = user.Role,
                CreatedAt = user.CreatedAt,
                IsArchived = user.IsArchived,
                ArchivedAt = user.ArchivedAt,
                Gender = user.Gender,
                DateOfBirth = user.DateOfBirth,
                Address = user.Address,
                Phone = user.Phone,
                ProfilePictureUrl = user.ProfilePictureUrl,
                Token = token
            });
        }

        // POST: api/auth/login
        [AllowAnonymous]
        [HttpPost("login")]
        public async Task<ActionResult<UserResponseDto>> Login([FromBody] LoginDto dto)
        {
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";

            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == dto.Email);
            if (user == null)
            {
                await _auditLogService.LogActionAsync(null, dto.Email, "Unknown", "Login Failed", "Attempted login with non-existent email address", ip, "Failed");
                return Unauthorized(new { error = "Invalid email or password." });
            }

            if (user.IsArchived)
            {
                await _auditLogService.LogActionAsync(user.UserId, user.Email, user.Role, "Login Blocked", "Attempted login on archived account", ip, "Failed");
                return Unauthorized(new { error = "This account has been archived. Please contact an administrator." });
            }

            // Verify password
            bool isValid = BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash);
            if (!isValid)
            {
                await _auditLogService.LogActionAsync(user.UserId, user.Email, user.Role, "Login Failed", "Invalid password entered for user account", ip, "Failed");
                return Unauthorized(new { error = "Invalid email or password." });
            }

            // Password valid — issue JWT directly (no OTP for regular login)
            var token = GenerateJwtToken(user);
            await _auditLogService.RecordLoginAsync(user.UserId, user.Email, user.Role, ip);
            await _auditLogService.LogActionAsync(user.UserId, user.Email, user.Role, "Login", "User authenticated successfully via email/password", ip, "Success");

            return Ok(new UserResponseDto
            {
                UserId = user.UserId,
                TenantId = user.TenantId,
                FullName = user.FullName,
                Email = user.Email,
                Role = user.Role,
                CreatedAt = user.CreatedAt,
                IsArchived = user.IsArchived,
                ArchivedAt = user.ArchivedAt,
                Gender = user.Gender,
                DateOfBirth = user.DateOfBirth,
                Address = user.Address,
                Phone = user.Phone,
                ProfilePictureUrl = user.ProfilePictureUrl,
                Token = token
            });
        }

        // POST: api/auth/google
        [AllowAnonymous]
        [HttpPost("google")]
        public async Task<ActionResult<UserResponseDto>> GoogleLogin([FromBody] GoogleLoginDto dto)
        {
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";

            if (string.IsNullOrWhiteSpace(dto.Email))
            {
                return BadRequest(new { error = "A valid Google account email is required." });
            }

            var cleanEmail = dto.Email.Trim().ToLowerInvariant();

            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == cleanEmail);
            if (user != null)
            {
                if (user.IsArchived)
                {
                    await _auditLogService.LogActionAsync(user.UserId, user.Email, user.Role, "Google Login Blocked", "Attempted Google login on archived account", ip, "Failed");
                    return Unauthorized(new { error = "This account has been archived. Please contact an administrator." });
                }

                // If profile picture is missing and provided by Google, update it
                if (string.IsNullOrEmpty(user.ProfilePictureUrl) && !string.IsNullOrWhiteSpace(dto.ProfilePictureUrl))
                {
                    user.ProfilePictureUrl = dto.ProfilePictureUrl;
                    await _context.SaveChangesAsync();
                }

                var token = GenerateJwtToken(user);
                await _auditLogService.RecordLoginAsync(user.UserId, user.Email, user.Role, ip);
                await _auditLogService.LogActionAsync(user.UserId, user.Email, user.Role, "Google Login", "User authenticated via Google — email OTP required", ip, "Success");

                // Google sign-in requires email OTP verification
                return Ok(new UserResponseDto
                {
                    UserId = user.UserId,
                    Email = user.Email,
                    FullName = user.FullName,
                    Role = user.Role,
                    RequiresTwoFactor = true,
                    TwoFactorEnabled = true,
                    Token = null  // No JWT until OTP is verified
                });
            }

            // If user does not exist, auto-register as Guest
            var displayName = !string.IsNullOrWhiteSpace(dto.FullName) ? dto.FullName.Trim() : cleanEmail.Split('@')[0];
            var randomSecret = Guid.NewGuid().ToString("N") + "!GAuth2026";
            var passwordHash = BCrypt.Net.BCrypt.HashPassword(randomSecret);

            var newUser = new User
            {
                TenantId = 1,
                FullName = displayName,
                Email = cleanEmail,
                PasswordHash = passwordHash,
                Role = "Guest",
                ProfilePictureUrl = dto.ProfilePictureUrl,
                CreatedAt = DateTime.UtcNow
            };

            _context.Users.Add(newUser);
            await _context.SaveChangesAsync();

            var newToken = GenerateJwtToken(newUser);
            await _auditLogService.LogActionAsync(newUser.UserId, newUser.Email, "Guest", "Google Registration", "New guest registered via Google — email OTP required", ip, "Success");
            await _auditLogService.RecordLoginAsync(newUser.UserId, newUser.Email, newUser.Role, ip);

            // New Google registration also requires email OTP
            return Ok(new UserResponseDto
            {
                UserId = newUser.UserId,
                Email = newUser.Email,
                FullName = newUser.FullName,
                Role = newUser.Role,
                RequiresTwoFactor = true,
                TwoFactorEnabled = true,
                Token = null  // No JWT until OTP is verified
            });
        }

        // POST: api/auth/logout
        [AllowAnonymous]
        [HttpPost("logout")]
        public async Task<IActionResult> Logout([FromBody] LogoutDto? dto)
        {
            int? userId = dto?.UserId;
            if (!userId.HasValue)
            {
                var sub = User.FindFirst(ClaimTypes.NameIdentifier)?.Value 
                          ?? User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
                if (int.TryParse(sub, out var parsedId))
                {
                    userId = parsedId;
                }
            }

            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            if (userId.HasValue)
            {
                await _auditLogService.RecordLogoutAsync(userId.Value, ip);
            }
            return Ok(new { message = "Logged out successfully." });
        }

        // GET: api/auth/me/{id}
        [Authorize]
        [HttpGet("me/{id}")]
        public async Task<ActionResult<UserResponseDto>> GetMe(int id)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null) return NotFound();

            return Ok(new UserResponseDto
            {
                UserId = user.UserId,
                TenantId = user.TenantId,
                FullName = user.FullName,
                Email = user.Email,
                Role = user.Role,
                CreatedAt = user.CreatedAt,
                IsArchived = user.IsArchived,
                ArchivedAt = user.ArchivedAt,
                Gender = user.Gender,
                DateOfBirth = user.DateOfBirth,
                Address = user.Address,
                Phone = user.Phone,
                ProfilePictureUrl = user.ProfilePictureUrl
            });
        }

        // POST: api/auth/upload-avatar
        [HttpPost("upload-avatar")]
        [RequestSizeLimit(10_000_000)] // 10MB limit
        public async Task<IActionResult> UploadAvatar([FromForm] IFormFile? file)
        {
            if (file == null || file.Length == 0)
            {
                file = Request.Form.Files.FirstOrDefault();
            }

            if (file == null || file.Length == 0)
            {
                return BadRequest(new { error = "No image file provided." });
            }

            var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".webp", ".gif" };
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (!allowedExtensions.Contains(extension))
            {
                return BadRequest(new { error = "Only image formats (.jpg, .jpeg, .png, .webp, .gif) are supported." });
            }

            var rootPath = _environment.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
            var uploadsFolder = Path.Combine(rootPath, "uploads", "profiles");
            if (!Directory.Exists(uploadsFolder))
            {
                Directory.CreateDirectory(uploadsFolder);
            }

            var uniqueFileName = $"avatar_{Guid.NewGuid():N}{extension}";
            var physicalPath = Path.Combine(uploadsFolder, uniqueFileName);

            using (var stream = new FileStream(physicalPath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            var relativeUrl = $"/uploads/profiles/{uniqueFileName}";
            return Ok(new { url = relativeUrl, fileName = uniqueFileName });
        }

        // PUT: api/auth/profile/{id}
        [HttpPut("profile/{id}")]
        public async Task<ActionResult<UserResponseDto>> UpdateProfile(int id, [FromBody] UpdateProfileDto dto)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null) return NotFound(new { error = "User account not found." });

            if (user.IsArchived) return BadRequest(new { error = "Cannot update an archived user profile." });

            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";

            // Optional Personal Information
            if (dto.FullName != null)
                user.FullName = dto.FullName.Trim();

            if (dto.Gender != null)
                user.Gender = string.IsNullOrWhiteSpace(dto.Gender) ? null : dto.Gender.Trim();

            if (dto.DateOfBirth.HasValue)
                user.DateOfBirth = dto.DateOfBirth.Value.Date;

            if (dto.Address != null)
                user.Address = string.IsNullOrWhiteSpace(dto.Address) ? null : dto.Address.Trim();

            if (dto.Phone != null)
                user.Phone = string.IsNullOrWhiteSpace(dto.Phone) ? null : dto.Phone.Trim();

            if (dto.ProfilePictureUrl != null)
                user.ProfilePictureUrl = dto.ProfilePictureUrl.Trim();

            // Optional Password Change
            if (!string.IsNullOrWhiteSpace(dto.NewPassword))
            {
                if (dto.NewPassword.Length < 6)
                {
                    return BadRequest(new { error = "Password must be at least 6 characters long." });
                }

                if (!string.IsNullOrWhiteSpace(dto.CurrentPassword))
                {
                    bool isCurrentValid = BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.PasswordHash);
                    if (!isCurrentValid)
                    {
                        await _auditLogService.LogActionAsync(user.UserId, user.Email, user.Role, "Password Change Failed", "Incorrect current password entered", ip, "Failed");
                        return BadRequest(new { error = "The current password entered is incorrect." });
                    }
                }

                user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
                await _auditLogService.LogActionAsync(user.UserId, user.Email, user.Role, "Change Password", "User updated account security password", ip);
            }

            await _context.SaveChangesAsync();
            await _auditLogService.LogActionAsync(user.UserId, user.Email, user.Role, "Update Profile", $"Updated profile details for {user.FullName} ({user.Email})", ip);

            return Ok(new UserResponseDto
            {
                UserId = user.UserId,
                TenantId = user.TenantId,
                FullName = user.FullName,
                Email = user.Email,
                Role = user.Role,
                CreatedAt = user.CreatedAt,
                IsArchived = user.IsArchived,
                ArchivedAt = user.ArchivedAt,
                Gender = user.Gender,
                DateOfBirth = user.DateOfBirth,
                Address = user.Address,
                Phone = user.Phone,
                ProfilePictureUrl = user.ProfilePictureUrl
            });
        }

        // GET: api/auth/seed
        [AllowAnonymous]
        [HttpGet("seed")]
        public async Task<ActionResult> SeedUsers()
        {
            // Ensure a tenant exists
            var tenant = await _context.Tenants.FirstOrDefaultAsync();
            if (tenant == null)
            {
                tenant = new Tenant
                {
                    TenantName = "AnaCom System Tenant",
                    Email = "system@anacom.com",
                    Phone = "123-456-7890",
                    Address = "Davao City, Philippines",
                    Status = "Active"
                };
                _context.Tenants.Add(tenant);
                await _context.SaveChangesAsync();
            }

            var passwordHash = BCrypt.Net.BCrypt.HashPassword("password123");
            var created = new List<string>();

            var seedAccounts = new[]
            {
                new { FullName = "System Admin",     Email = "admin@anacom.com",   Role = "Admin"   },
                new { FullName = "Hotel Partner",    Email = "partner@anacom.com", Role = "Partner" },
                new { FullName = "Hotel Manager",    Email = "manager@anacom.com", Role = "Partner" },
                new { FullName = "Front Desk Staff", Email = "staff@anacom.com",   Role = "Staff"   },
                new { FullName = "Valued Guest",     Email = "guest@anacom.com",   Role = "Guest"   }
            };

            foreach (var acct in seedAccounts)
            {
                if (!await _context.Users.AnyAsync(u => u.Email == acct.Email))
                {
                    _context.Users.Add(new User
                    {
                        TenantId = tenant.TenantId,
                        FullName = acct.FullName,
                        Email = acct.Email,
                        PasswordHash = passwordHash,
                        Role = acct.Role,
                        CreatedAt = DateTime.UtcNow
                    });
                    created.Add(acct.Email);
                }
            }

            await _context.SaveChangesAsync();

            if (created.Count == 0)
                return Ok(new { message = "All accounts already exist. Login with password 'password123'.", accounts = seedAccounts.Select(a => a.Email) });

            return Ok(new { message = $"Created {created.Count} account(s). Password for all: 'password123'.", created });
        }

        // ── JWT Token Generator ────────────────────────────
        private string GenerateJwtToken(User user)
        {
            var key = _configuration["Jwt:SecretKey"] ?? "AnaCom_DefaultKey_2026";
            var issuer = _configuration["Jwt:Issuer"] ?? "AnaCom";
            var audience = _configuration["Jwt:Audience"] ?? "AnaCom";
            var expirationMinutes = int.Parse(_configuration["Jwt:ExpirationMinutes"] ?? "480");

            var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
            var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

            var claims = new[]
            {
                new Claim(JwtRegisteredClaimNames.Sub, user.UserId.ToString()),
                new Claim(JwtRegisteredClaimNames.Email, user.Email),
                new Claim(ClaimTypes.Name, user.FullName),
                new Claim(ClaimTypes.Role, user.Role),
                new Claim("tenantId", user.TenantId.ToString()),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
            };

            var token = new JwtSecurityToken(
                issuer: issuer,
                audience: audience,
                claims: claims,
                expires: DateTime.UtcNow.AddMinutes(expirationMinutes),
                signingCredentials: credentials
            );

            return new JwtSecurityTokenHandler().WriteToken(token);
        }
    }

    // ── Auth DTOs ────────────────────────────────────
    public class RegisterDto
    {
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
        public string ConfirmPassword { get; set; } = string.Empty;
    }

    public class LoginDto
    {
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }

    public class LogoutDto
    {
        public int? UserId { get; set; }
    }
}
