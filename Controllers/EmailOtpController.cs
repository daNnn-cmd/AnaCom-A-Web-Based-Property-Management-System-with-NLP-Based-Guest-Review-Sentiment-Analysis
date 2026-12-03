using AnaComsystem.Data;
using AnaComsystem.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Net;
using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;

namespace AnaComsystem.Controllers
{
    [Route("api/auth/otp")]
    [ApiController]
    public class EmailOtpController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly IConfiguration _configuration;

        public EmailOtpController(ApplicationDbContext context, IConfiguration configuration)
        {
            _context = context;
            _configuration = configuration;
        }

        // ── POST /api/auth/otp/send ───────────────────────────────────────────
        // Generates a 6-digit OTP, stores it in the Users table, and emails it.
        [AllowAnonymous]
        [HttpPost("send")]
        public async Task<IActionResult> SendOtp([FromBody] OtpSendDto dto)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == dto.Email.Trim().ToLower());
            if (user == null)
                return NotFound(new { error = "No account found with this email." });

            // Generate a 6-digit numeric OTP
            var otp = RandomNumberGenerator.GetInt32(100000, 999999).ToString();
            var expiresAt = DateTime.UtcNow.AddMinutes(5); // 5-minute validity

            user.OtpCode = otp;
            user.OtpExpiresAt = expiresAt;
            await _context.SaveChangesAsync();

            // Send the OTP email
            try
            {
                await SendOtpEmail(user.Email, user.FullName, otp);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[OTP] Email send failed: {ex.Message}");
                return StatusCode(500, new { error = "Failed to send verification email. Please check SMTP configuration." });
            }

            return Ok(new { message = "Verification code sent to your email.", email = MaskEmail(user.Email) });
        }

        // ── POST /api/auth/otp/verify ─────────────────────────────────────────
        // Verifies the 6-digit code. On success, returns a full JWT + user data.
        [AllowAnonymous]
        [HttpPost("verify")]
        public async Task<IActionResult> VerifyOtp([FromBody] OtpVerifyDto dto)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == dto.Email.Trim().ToLower());
            if (user == null)
                return NotFound(new { error = "Account not found." });

            if (string.IsNullOrEmpty(user.OtpCode) || user.OtpExpiresAt == null)
                return BadRequest(new { error = "No verification code was requested. Please request a new one." });

            if (DateTime.UtcNow > user.OtpExpiresAt.Value)
            {
                user.OtpCode = null;
                user.OtpExpiresAt = null;
                await _context.SaveChangesAsync();
                return BadRequest(new { error = "Code expired. Please request a new one." });
            }

            if (user.OtpCode != dto.Code.Trim())
                return Unauthorized(new { error = "Invalid code. Please check your email and try again." });

            // OTP valid — clear it and issue JWT
            user.OtpCode = null;
            user.OtpExpiresAt = null;
            user.TwoFactorEnabled = true; // mark that email OTP is active
            await _context.SaveChangesAsync();

            var token = GenerateJwtToken(user);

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
                TwoFactorEnabled = true,
                Token = token
            });
        }

        // ── POST /api/auth/otp/resend ─────────────────────────────────────────
        [AllowAnonymous]
        [HttpPost("resend")]
        public async Task<IActionResult> ResendOtp([FromBody] OtpSendDto dto)
        {
            return await SendOtp(dto);
        }

        // ── Helpers ───────────────────────────────────────────────────────────

        private static string MaskEmail(string email)
        {
            var parts = email.Split('@');
            if (parts.Length != 2 || parts[0].Length < 2) return "***@" + (parts.Length > 1 ? parts[1] : "email.com");
            var local = parts[0];
            var masked = local[0] + new string('*', Math.Max(local.Length - 2, 1)) + local[^1];
            return masked + "@" + parts[1];
        }

        private string GenerateJwtToken(AnaComsystem.Models.User user)
        {
            var key = _configuration["Jwt:SecretKey"] ?? "AnaCom_DefaultKey_2026";
            var issuer = _configuration["Jwt:Issuer"] ?? "AnaCom";
            var audience = _configuration["Jwt:Audience"] ?? "AnaCom";
            var expirationMinutes = int.Parse(_configuration["Jwt:ExpirationMinutes"] ?? "480");

            var securityKey = new Microsoft.IdentityModel.Tokens.SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
            var credentials = new Microsoft.IdentityModel.Tokens.SigningCredentials(securityKey, Microsoft.IdentityModel.Tokens.SecurityAlgorithms.HmacSha256);

            var claims = new[]
            {
                new System.Security.Claims.Claim(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub, user.UserId.ToString()),
                new System.Security.Claims.Claim(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Email, user.Email),
                new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.Name, user.FullName),
                new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.Role, user.Role),
                new System.Security.Claims.Claim("tenantId", user.TenantId.ToString()),
                new System.Security.Claims.Claim(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
            };

            var token = new System.IdentityModel.Tokens.Jwt.JwtSecurityToken(
                issuer: issuer,
                audience: audience,
                claims: claims,
                expires: DateTime.UtcNow.AddMinutes(expirationMinutes),
                signingCredentials: credentials
            );

            return new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler().WriteToken(token);
        }

        private async Task SendOtpEmail(string toEmail, string fullName, string otpCode)
        {
            var smtpHost = _configuration["Smtp:Host"] ?? "smtp.gmail.com";
            var smtpPort = int.Parse(_configuration["Smtp:Port"] ?? "587");
            var smtpUser = _configuration["Smtp:Username"] ?? "";
            var smtpPass = _configuration["Smtp:Password"] ?? "";
            var fromEmail = _configuration["Smtp:FromEmail"] ?? smtpUser;
            var fromName = _configuration["Smtp:FromName"] ?? "AnaCom System";

            if (string.IsNullOrWhiteSpace(smtpUser) || string.IsNullOrWhiteSpace(smtpPass))
                throw new InvalidOperationException("SMTP credentials are not configured. Set Smtp:Username and Smtp:Password in appsettings.json.");

            var htmlBody = $@"
<!DOCTYPE html>
<html>
<head><meta charset='utf-8'></head>
<body style='font-family:Inter,Arial,sans-serif;background:#f8fafc;margin:0;padding:24px;'>
  <div style='max-width:480px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.07);'>
    <div style='background:linear-gradient(135deg,#0a0f1e,#1e3a8a);padding:24px 28px;text-align:center;'>
      <div style='font-size:22px;font-weight:900;color:#fff;letter-spacing:-0.5px;'>AnaCom</div>
      <div style='font-size:11px;font-weight:600;color:#93c5fd;text-transform:uppercase;letter-spacing:2px;margin-top:4px;'>Email Verification Code</div>
    </div>
    <div style='padding:28px 28px 20px;text-align:center;'>
      <p style='font-size:15px;font-weight:700;color:#0f172a;margin:0 0 6px;'>Hi {fullName},</p>
      <p style='font-size:13px;color:#475569;line-height:1.6;margin:0 0 24px;'>
        Use the following code to verify your AnaCom account. This code expires in <strong>5 minutes</strong>.
      </p>

      <div style='background:#eff6ff;border:2px solid #bfdbfe;border-radius:16px;padding:20px;margin:0 auto 20px;display:inline-block;'>
        <div style='font-family:monospace;font-size:36px;font-weight:900;color:#1e40af;letter-spacing:12px;padding:4px 12px;'>
          {otpCode}
        </div>
      </div>

      <p style='font-size:12px;color:#94a3b8;margin:0 0 8px;'>Enter this code on the AnaCom login screen.</p>

      <div style='background:#fefce8;border:1px solid #fde68a;border-radius:10px;padding:12px;margin-top:16px;text-align:left;'>
        <p style='font-size:11px;color:#78350f;margin:0;'><strong>⚠ Security Notice:</strong> If you didn't request this code, please ignore this email. Never share this code with anyone.</p>
      </div>
    </div>
    <div style='background:#f8fafc;border-top:1px solid #e2e8f0;padding:14px 28px;text-align:center;'>
      <p style='font-size:11px;color:#94a3b8;margin:0;'>© 2026 AnaCom Hospitality System · Davao City, Philippines</p>
    </div>
  </div>
</body>
</html>";

            using var client = new SmtpClient(smtpHost, smtpPort)
            {
                EnableSsl = true,
                Credentials = new NetworkCredential(smtpUser, smtpPass),
                DeliveryMethod = SmtpDeliveryMethod.Network
            };

            var msg = new MailMessage
            {
                From = new MailAddress(fromEmail, fromName),
                Subject = $"🔐 Your AnaCom verification code: {otpCode}",
                Body = htmlBody,
                IsBodyHtml = true
            };
            msg.To.Add(toEmail);

            await client.SendMailAsync(msg);
        }
    }

    // ── DTOs ──────────────────────────────────────────────────────────────────
    public class OtpSendDto
    {
        public string Email { get; set; } = string.Empty;
    }

    public class OtpVerifyDto
    {
        public string Email { get; set; } = string.Empty;
        public string Code { get; set; } = string.Empty;
    }
}

