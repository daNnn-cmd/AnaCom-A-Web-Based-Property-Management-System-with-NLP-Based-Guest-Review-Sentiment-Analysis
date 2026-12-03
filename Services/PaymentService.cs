using AnaComsystem.Data;
using AnaComsystem.DTOs;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Services
{
    public class PaymentService : IPaymentService
    {
        private readonly ApplicationDbContext _context;

        public PaymentService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<PaymentResponseDto>> GetAllAsync()
        {
            return await _context.Payments
                .Select(p => MapToResponse(p))
                .ToListAsync();
        }

        public async Task<PaymentResponseDto?> GetByIdAsync(int id)
        {
            var payment = await _context.Payments.FindAsync(id);
            return payment == null ? null : MapToResponse(payment);
        }

        public async Task<PaymentResponseDto> CreateAsync(CreatePaymentDto dto)
        {
            var payment = new Payment
            {
                BookingId = dto.BookingId,
                Amount = dto.Amount,
                TaxAmount = dto.TaxAmount,
                ServiceFee = dto.ServiceFee,
                Method = dto.Method,
                Status = dto.Status,
                PaymentDate = DateTime.UtcNow
            };

            _context.Payments.Add(payment);
            await _context.SaveChangesAsync();

            return MapToResponse(payment);
        }

        public async Task<PaymentResponseDto?> UpdateAsync(int id, UpdatePaymentDto dto)
        {
            var payment = await _context.Payments.FindAsync(id);
            if (payment == null) return null;

            payment.Amount = dto.Amount;
            payment.TaxAmount = dto.TaxAmount;
            payment.ServiceFee = dto.ServiceFee;
            payment.Method = dto.Method;
            payment.Status = dto.Status;

            await _context.SaveChangesAsync();

            return MapToResponse(payment);
        }

        public async Task<bool> DeleteAsync(int id)
        {
            var payment = await _context.Payments.FindAsync(id);
            if (payment == null) return false;

            _context.Payments.Remove(payment);
            await _context.SaveChangesAsync();

            return true;
        }

        private static PaymentResponseDto MapToResponse(Payment payment) => new()
        {
            PaymentId = payment.PaymentId,
            BookingId = payment.BookingId,
            Amount = payment.Amount,
            TaxAmount = payment.TaxAmount,
            ServiceFee = payment.ServiceFee,
            Method = payment.Method,
            Status = payment.Status,
            PaymentDate = payment.PaymentDate
        };    }
}

