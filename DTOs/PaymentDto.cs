using System.ComponentModel.DataAnnotations;

namespace AnaComsystem.DTOs
{
    // ── Create ───────────────────────────────────────────
    public class CreatePaymentDto
    {
        [Required]
        public int BookingId { get; set; } 

        [Required]
        [Range(0.01, double.MaxValue, ErrorMessage = "Amount must be greater than 0.")]
        public decimal Amount { get; set; }

        [Required]
        [Range(0, double.MaxValue)]
        public decimal TaxAmount { get; set; }

        [Required]
        [Range(0, double.MaxValue)]
        public decimal ServiceFee { get; set; }

        [Required]
        [RegularExpression("^(Cash|GCash|Bank Transfer|Credit Card|Debit Card)$",
            ErrorMessage = "Method must be Cash, GCash, Bank Transfer, Credit Card, or Debit Card.")]
        public string Method { get; set; } = string.Empty;

        [Required]
        [RegularExpression("^(Pending|Completed|Refunded|Settled)$",
            ErrorMessage = "Status must be Pending, Completed, Refunded, or Settled.")]
        public string Status { get; set; } = "Pending";
    }

    // ── Update ───────────────────────────────────────────
    public class UpdatePaymentDto
    {
        [Required]
        [Range(0.01, double.MaxValue, ErrorMessage = "Amount must be greater than 0.")]
        public decimal Amount { get; set; }

        [Required]
        [Range(0, double.MaxValue)]
        public decimal TaxAmount { get; set; }

        [Required]
        [Range(0, double.MaxValue)]
        public decimal ServiceFee { get; set; }

        [Required]
        [RegularExpression("^(Cash|GCash|Bank Transfer|Credit Card|Debit Card)$",
            ErrorMessage = "Method must be Cash, GCash, Bank Transfer, Credit Card, or Debit Card.")]
        public string Method { get; set; } = string.Empty;

        [Required]
        [RegularExpression("^(Pending|Completed|Refunded|Settled)$",
            ErrorMessage = "Status must be Pending, Completed, Refunded, or Settled.")]
        public string Status { get; set; } = string.Empty;
    }

    // ── Response ─────────────────────────────────────────
    public class PaymentResponseDto
    {
        public int PaymentId { get; set; } 
        public int BookingId { get; set; } 
        public decimal Amount { get; set; }
        public decimal TaxAmount { get; set; }
        public decimal ServiceFee { get; set; }
        public string Method { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public DateTime PaymentDate { get; set; }
    }
}

