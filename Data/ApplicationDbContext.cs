using System;
using System.Collections.Generic;
using AnaComsystem.Models;
using Microsoft.EntityFrameworkCore;

namespace AnaComsystem.Data;

public partial class ApplicationDbContext : DbContext
{
    public ApplicationDbContext()
    {
    }

    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<AuditLog> AuditLogs { get; set; }

    public virtual DbSet<Booking> Bookings { get; set; }

    public virtual DbSet<Complaint> Complaints { get; set; }

    public virtual DbSet<ComplaintCategory> ComplaintCategories { get; set; }

    public virtual DbSet<ComplaintCategoryAssignment> ComplaintCategoryAssignments { get; set; }

    public virtual DbSet<ComplaintSentimentAnalysis> ComplaintSentimentAnalyses { get; set; }

    public virtual DbSet<Hotel> Hotels { get; set; }

    public virtual DbSet<LoyaltyTier> LoyaltyTiers { get; set; }

    public virtual DbSet<Notification> Notifications { get; set; }

    public virtual DbSet<Payment> Payments { get; set; }

    public virtual DbSet<Review> Reviews { get; set; }

    public virtual DbSet<ReviewCategoryAssignment> ReviewCategoryAssignments { get; set; }

    public virtual DbSet<Room> Rooms { get; set; }

    public virtual DbSet<RoomType> RoomTypes { get; set; }

    public virtual DbSet<SentimentAnalysis> SentimentAnalyses { get; set; }

    public virtual DbSet<Tenant> Tenants { get; set; }

    public virtual DbSet<User> Users { get; set; }

    public virtual DbSet<UserLoyalty> UserLoyalties { get; set; }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        if (!optionsBuilder.IsConfigured)
        {
            optionsBuilder.UseSqlServer("Name=ConnectionStrings:DefaultConnection");
        }
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AuditLog>(entity =>
        {
            entity.HasKey(e => e.LogId).HasName("PK__AuditLog__5E5499A8DA87FE98");

            entity.HasIndex(e => e.UserId, "IX_AuditLogs_UserID");

            entity.Property(e => e.LogId).HasColumnName("LogID");
            entity.Property(e => e.Action)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.Username)
                .HasMaxLength(150)
                .IsUnicode(false);
            entity.Property(e => e.Role)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.Details)
                .HasColumnType("nvarchar(max)");
            entity.Property(e => e.Ipaddress)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasColumnName("IPAddress");
            entity.Property(e => e.LogDate)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime");
            entity.Property(e => e.LoginTime)
                .HasColumnType("datetime");
            entity.Property(e => e.LogoutTime)
                .HasColumnType("datetime");
            entity.Property(e => e.Status)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.UserId).HasColumnName("UserID");

            entity.HasOne(d => d.User).WithMany(p => p.AuditLogs)
                .HasForeignKey(d => d.UserId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK_AuditLogs_Users");
        });

        modelBuilder.Entity<Booking>(entity =>
        {
            entity.HasKey(e => e.BookingId).HasName("PK__Bookings__73951ACD0CC51B3F");

            entity.HasIndex(e => e.RoomId, "IX_Bookings_RoomID");

            entity.HasIndex(e => e.Status, "IX_Bookings_Status");

            entity.HasIndex(e => e.UserId, "IX_Bookings_UserID");

            entity.Property(e => e.BookingId).HasColumnName("BookingID");
            entity.Property(e => e.BookingDate)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime");
            entity.Property(e => e.RoomId).HasColumnName("RoomID");
            entity.Property(e => e.Status)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.UserId).HasColumnName("UserID");
            entity.Property(e => e.ActualCheckInTime).HasColumnType("datetime");
            entity.Property(e => e.ActualCheckOutTime).HasColumnType("datetime");

            entity.HasOne(d => d.Room).WithMany(p => p.Bookings)
                .HasForeignKey(d => d.RoomId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Bookings_Rooms");

            entity.HasOne(d => d.User).WithMany(p => p.Bookings)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Bookings_Users");
        });

        modelBuilder.Entity<Complaint>(entity =>
        {
            entity.ToTable("Feedbacks");
            entity.HasKey(e => e.ComplaintId).HasName("PK__Complain__740D89AF34FF3583");

            entity.HasIndex(e => e.BookingId, "IX_Complaints_BookingID");

            entity.HasIndex(e => e.HotelId, "IX_Complaints_HotelID");

            entity.HasIndex(e => e.RoomId, "IX_Complaints_RoomID");

            entity.HasIndex(e => e.Status, "IX_Complaints_Status");

            entity.HasIndex(e => e.UserId, "IX_Complaints_UserID");

            entity.Property(e => e.ComplaintId).HasColumnName("FeedbackID");
            entity.Property(e => e.BookingId).HasColumnName("BookingID");
            entity.Property(e => e.Category)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.ComplaintDate)
                .HasColumnName("FeedbackDate")
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime");
            entity.Property(e => e.Description)
                .HasMaxLength(2000)
                .IsUnicode(false);
            entity.Property(e => e.HotelId).HasColumnName("HotelID");
            entity.Property(e => e.PhotoPath)
                .HasMaxLength(500)
                .IsUnicode(false);
            entity.Property(e => e.ResolvedDate).HasColumnType("datetime");
            entity.Property(e => e.RoomId).HasColumnName("RoomID");
            entity.Property(e => e.Status)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.Urgency)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.UserId).HasColumnName("UserID");

            entity.HasOne(d => d.Booking).WithMany(p => p.Complaints)
                .HasForeignKey(d => d.BookingId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Complaints_Bookings");

            entity.HasOne(d => d.Hotel).WithMany(p => p.Complaints)
                .HasForeignKey(d => d.HotelId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Complaints_Hotels");

            entity.HasOne(d => d.Room).WithMany(p => p.Complaints)
                .HasForeignKey(d => d.RoomId)
                .HasConstraintName("FK_Complaints_Rooms");

            entity.HasOne(d => d.User).WithMany(p => p.Complaints)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Complaints_Users");
        });

        modelBuilder.Entity<ComplaintCategory>(entity =>
        {
            entity.ToTable("FeedbackCategories");
            entity.HasKey(e => e.CategoryId).HasName("PK__Complain__19093A2B69B0C2F0");

            entity.HasIndex(e => e.CategoryName, "UQ__Complain__8517B2E023C0B5B3").IsUnique();

            entity.Property(e => e.CategoryId).HasColumnName("CategoryID");
            entity.Property(e => e.CategoryName)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.Description)
                .HasMaxLength(500)
                .IsUnicode(false);
        });

        modelBuilder.Entity<ComplaintCategoryAssignment>(entity =>
        {
            entity.ToTable("FeedbackCategoryAssignments");
            entity.HasKey(e => e.ComplaintCategoryAssignmentId).HasName("PK__Complain__0C6A105103556203");

            entity.HasIndex(e => e.CategoryId, "IX_ComplaintCategoryAssignments_CategoryID");

            entity.HasIndex(e => e.ComplaintId, "IX_ComplaintCategoryAssignments_ComplaintID");

            entity.HasIndex(e => new { e.ComplaintId, e.CategoryId }, "UQ_ComplaintCategoryAssignments").IsUnique();

            entity.Property(e => e.ComplaintCategoryAssignmentId).HasColumnName("FeedbackCategoryAssignmentID");
            entity.Property(e => e.AssignedDate)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime");
            entity.Property(e => e.CategoryId).HasColumnName("CategoryID");
            entity.Property(e => e.ComplaintId).HasColumnName("FeedbackID");

            entity.HasOne(d => d.Category).WithMany(p => p.ComplaintCategoryAssignments)
                .HasForeignKey(d => d.CategoryId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_ComplaintCategoryAssignments_Categories");

            entity.HasOne(d => d.Complaint).WithMany(p => p.ComplaintCategoryAssignments)
                .HasForeignKey(d => d.ComplaintId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_ComplaintCategoryAssignments_Complaints");
        });

        modelBuilder.Entity<ComplaintSentimentAnalysis>(entity =>
        {
            entity.ToTable("FeedbackSentimentAnalysis");
            entity.HasKey(e => e.ComplaintSentimentId).HasName("PK__Complain__AD53F6611A00084F");

            entity.HasIndex(e => e.ComplaintId, "IX_ComplaintSentimentAnalysis_ComplaintID");

            entity.Property(e => e.ComplaintSentimentId).HasColumnName("FeedbackSentimentID");
            entity.Property(e => e.ComplaintId).HasColumnName("FeedbackID");
            entity.Property(e => e.ConfidenceScore).HasColumnType("decimal(5, 4)");
            entity.Property(e => e.ProcessedDate)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime");
            entity.Property(e => e.Sentiment)
                .HasMaxLength(50)
                .IsUnicode(false);

            entity.HasOne(d => d.Complaint).WithMany(p => p.ComplaintSentimentAnalyses)
                .HasForeignKey(d => d.ComplaintId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_ComplaintSentimentAnalysis_Complaints");
        });

        modelBuilder.Entity<Hotel>(entity =>
        {
            entity.HasKey(e => e.HotelId).HasName("PK__Hotels__46023BBF7585ADB5");

            entity.HasIndex(e => e.TenantId, "IX_Hotels_TenantID");

            entity.Property(e => e.HotelId).HasColumnName("HotelID");
            entity.Property(e => e.Address)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.City)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.Country)
                .HasMaxLength(50)
                .IsUnicode(false)
                .HasDefaultValue("Philippines");
            entity.Property(e => e.Description)
                .HasMaxLength(1000)
                .IsUnicode(false);
            entity.Property(e => e.HotelName)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.HotelType)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.TenantId).HasColumnName("TenantID");
            entity.Property(e => e.ImageUrl)
                .HasMaxLength(500);
            entity.Property(e => e.Images);
            entity.Property(e => e.PricePerNight)
                .HasColumnType("decimal(18, 2)");
            entity.Property(e => e.IsArchived)
                .HasDefaultValue(false);
            entity.Property(e => e.ArchivedAt)
                .HasColumnType("datetime");

            entity.HasOne(d => d.Tenant).WithMany(p => p.Hotels)
                .HasForeignKey(d => d.TenantId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Hotels_Tenants");
        });

        modelBuilder.Entity<LoyaltyTier>(entity =>
        {
            entity.HasKey(e => e.TierId).HasName("PK__LoyaltyT__362F55FD185EF0EC");

            entity.HasIndex(e => e.TierName, "UQ__LoyaltyT__DB82ACA11D6F9CF9").IsUnique();

            entity.Property(e => e.TierId).HasColumnName("TierID");
            entity.Property(e => e.DiscountPercent).HasColumnType("decimal(5, 2)");
            entity.Property(e => e.TierName)
                .HasMaxLength(50)
                .IsUnicode(false);
        });

        modelBuilder.Entity<Notification>(entity =>
        {
            entity.HasKey(e => e.NotificationId).HasName("PK__Notifica__20CF2E324DA2A7C2");

            entity.HasIndex(e => e.ComplaintId, "IX_Notifications_ComplaintID");

            entity.HasIndex(e => e.RecipientUserId, "IX_Notifications_RecipientUserID");

            entity.Property(e => e.NotificationId).HasColumnName("NotificationID");
            entity.Property(e => e.ComplaintId).HasColumnName("FeedbackID");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime");
            entity.Property(e => e.Message)
                .HasMaxLength(1000)
                .IsUnicode(false);
            entity.Property(e => e.NotificationType)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.ReadAt).HasColumnType("datetime");
            entity.Property(e => e.RecipientUserId).HasColumnName("RecipientUserID");

            entity.HasOne(d => d.Complaint).WithMany(p => p.Notifications)
                .HasForeignKey(d => d.ComplaintId)
                .HasConstraintName("FK_Notifications_Complaints");

            entity.HasOne(d => d.RecipientUser).WithMany(p => p.Notifications)
                .HasForeignKey(d => d.RecipientUserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Notifications_Users");
        });

        modelBuilder.Entity<Payment>(entity =>
        {
            entity.HasKey(e => e.PaymentId).HasName("PK__Payments__9B556A5850BF6D4B");

            entity.HasIndex(e => e.BookingId, "IX_Payments_BookingID");

            entity.Property(e => e.PaymentId).HasColumnName("PaymentID");
            entity.Property(e => e.Amount).HasColumnType("decimal(12, 2)");
            entity.Property(e => e.BookingId).HasColumnName("BookingID");
            entity.Property(e => e.Method)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.PaymentDate)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime");
            entity.Property(e => e.ServiceFee).HasColumnType("decimal(12, 2)");
            entity.Property(e => e.Status)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.TaxAmount).HasColumnType("decimal(12, 2)");

            entity.HasOne(d => d.Booking).WithMany(p => p.Payments)
                .HasForeignKey(d => d.BookingId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Payments_Bookings");
        });

        modelBuilder.Entity<Review>(entity =>
        {
            entity.HasKey(e => e.ReviewId).HasName("PK__Reviews__74BC79AEE8B154D8");

            entity.HasIndex(e => e.HotelId, "IX_Reviews_HotelID");

            entity.HasIndex(e => e.UserId, "IX_Reviews_UserID");

            entity.Property(e => e.ReviewId).HasColumnName("ReviewID");
            entity.Property(e => e.BookingId).HasColumnName("BookingID");
            entity.Property(e => e.Comment)
                .HasMaxLength(1000)
                .IsUnicode(false);
            entity.Property(e => e.HotelId).HasColumnName("HotelID");
            entity.Property(e => e.ReviewDate)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime");
            entity.Property(e => e.UserId).HasColumnName("UserID");

            entity.HasOne(d => d.Booking).WithMany(p => p.Reviews)
                .HasForeignKey(d => d.BookingId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("FK_Reviews_Bookings");

            entity.HasOne(d => d.Hotel).WithMany(p => p.Reviews)
                .HasForeignKey(d => d.HotelId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Reviews_Hotels");

            entity.HasOne(d => d.User).WithMany(p => p.Reviews)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Reviews_Users");
        });

        modelBuilder.Entity<ReviewCategoryAssignment>(entity =>
        {
            entity.HasKey(e => e.ReviewCategoryAssignmentId).HasName("PK__ReviewCa__7E0ED0813329657F");

            entity.HasIndex(e => e.CategoryId, "IX_ReviewCategoryAssignments_CategoryID");

            entity.HasIndex(e => e.ReviewId, "IX_ReviewCategoryAssignments_ReviewID");

            entity.HasIndex(e => new { e.ReviewId, e.CategoryId }, "UQ_ReviewCategoryAssignments").IsUnique();

            entity.Property(e => e.ReviewCategoryAssignmentId).HasColumnName("ReviewCategoryAssignmentID");
            entity.Property(e => e.AssignedDate)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime");
            entity.Property(e => e.CategoryId).HasColumnName("CategoryID");
            entity.Property(e => e.ReviewId).HasColumnName("ReviewID");

            entity.HasOne(d => d.Category).WithMany(p => p.ReviewCategoryAssignments)
                .HasForeignKey(d => d.CategoryId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_ReviewCategoryAssignments_Categories");

            entity.HasOne(d => d.Review).WithMany(p => p.ReviewCategoryAssignments)
                .HasForeignKey(d => d.ReviewId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_ReviewCategoryAssignments_Reviews");
        });

        modelBuilder.Entity<Room>(entity =>
        {
            entity.HasKey(e => e.RoomId).HasName("PK__Rooms__32863919FBCE57B3");

            entity.HasIndex(e => e.RoomTypeId, "IX_Rooms_RoomTypeID");

            entity.Property(e => e.RoomId).HasColumnName("RoomID");
            entity.Property(e => e.RoomNumber)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.RoomTypeId).HasColumnName("RoomTypeID");
            entity.Property(e => e.Status)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.ImageUrl)
                .HasMaxLength(500)
                .IsUnicode(true);
            entity.Property(e => e.IsArchived).HasDefaultValue(false);
            entity.Property(e => e.ArchivedAt).HasColumnType("datetime");

            entity.HasOne(d => d.RoomType).WithMany(p => p.Rooms)
                .HasForeignKey(d => d.RoomTypeId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Rooms_RoomTypes");
        });

        modelBuilder.Entity<RoomType>(entity =>
        {
            entity.HasKey(e => e.RoomTypeId).HasName("PK__RoomType__BCC8961140AEAB90");

            entity.HasIndex(e => e.HotelId, "IX_RoomTypes_HotelID");

            entity.Property(e => e.RoomTypeId).HasColumnName("RoomTypeID");
            entity.Property(e => e.Amenities)
                .HasMaxLength(1000)
                .IsUnicode(false);
            entity.Property(e => e.Description)
                .HasMaxLength(1000)
                .IsUnicode(false);
            entity.Property(e => e.ImageUrl)
                .HasMaxLength(500)
                .IsUnicode(true);
            entity.Property(e => e.Images)
                .IsUnicode(true);
            entity.Property(e => e.HotelId).HasColumnName("HotelID");
            entity.Property(e => e.PricePerNight).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.TypeName)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.IsArchived).HasDefaultValue(false);
            entity.Property(e => e.ArchivedAt).HasColumnType("datetime");

            entity.HasOne(d => d.Hotel).WithMany(p => p.RoomTypes)
                .HasForeignKey(d => d.HotelId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_RoomTypes_Hotels");
        });

        modelBuilder.Entity<SentimentAnalysis>(entity =>
        {
            entity.HasKey(e => e.SentimentId).HasName("PK__Sentimen__E7C2417180345DD2");

            entity.ToTable("SentimentAnalysis");

            entity.HasIndex(e => e.ReviewId, "IX_SentimentAnalysis_ReviewID");

            entity.Property(e => e.SentimentId).HasColumnName("SentimentID");
            entity.Property(e => e.ConfidenceScore).HasColumnType("decimal(5, 4)");
            entity.Property(e => e.ProcessedDate)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime");
            entity.Property(e => e.ReviewId).HasColumnName("ReviewID");
            entity.Property(e => e.Sentiment)
                .HasMaxLength(50)
                .IsUnicode(false);

            entity.HasOne(d => d.Review).WithMany(p => p.SentimentAnalyses)
                .HasForeignKey(d => d.ReviewId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_SentimentAnalysis_Reviews");
        });

        modelBuilder.Entity<Tenant>(entity =>
        {
            entity.HasKey(e => e.TenantId).HasName("PK__Tenants__2E9B478192B4ECF9");

            entity.HasIndex(e => e.Email, "UQ__Tenants__A9D105348FD9A150").IsUnique();

            entity.Property(e => e.TenantId).HasColumnName("TenantID");
            entity.Property(e => e.Address)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.Email)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.Phone)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.Status)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.TenantName)
                .HasMaxLength(100)
                .IsUnicode(false);
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.UserId).HasName("PK__Users__1788CCACF0B59C84");

            entity.HasIndex(e => e.TenantId, "IX_Users_TenantID");

            entity.HasIndex(e => e.Email, "UQ__Users__A9D10534CF9A991B").IsUnique();

            entity.Property(e => e.UserId).HasColumnName("UserID");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(getdate())")
                .HasColumnType("datetime");
            entity.Property(e => e.Email)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.FullName)
                .HasMaxLength(100)
                .IsUnicode(false);
            entity.Property(e => e.PasswordHash)
                .HasMaxLength(255)
                .IsUnicode(false);
            entity.Property(e => e.Role)
                .HasMaxLength(50)
                .IsUnicode(false);
            entity.Property(e => e.TenantId).HasColumnName("TenantID");
            entity.Property(e => e.IsArchived)
                .HasDefaultValue(false);
            entity.Property(e => e.ArchivedAt)
                .HasColumnType("datetime");
            entity.Property(e => e.Gender)
                .HasMaxLength(50);
            entity.Property(e => e.DateOfBirth)
                .HasColumnType("date");
            entity.Property(e => e.Address)
                .HasMaxLength(500);
            entity.Property(e => e.Phone)
                .HasMaxLength(50);
            entity.Property(e => e.ProfilePictureUrl);

            entity.Property(e => e.TwoFactorEnabled)
                .HasDefaultValue(false);
            entity.Property(e => e.OtpCode)
                .HasMaxLength(10)
                .IsUnicode(false);
            entity.Property(e => e.OtpExpiresAt)
                .HasColumnType("datetime");

            entity.HasOne(d => d.Tenant).WithMany(p => p.Users)
                .HasForeignKey(d => d.TenantId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Users_Tenants");
        });

        modelBuilder.Entity<UserLoyalty>(entity =>
        {
            entity.HasKey(e => e.LoyaltyId).HasName("PK__UserLoya__8D457913B0EF10A0");

            entity.ToTable("UserLoyalty");

            entity.HasIndex(e => e.UserId, "IX_UserLoyalty_UserID");

            entity.Property(e => e.LoyaltyId).HasColumnName("LoyaltyID");
            entity.Property(e => e.TierId).HasColumnName("TierID");
            entity.Property(e => e.UserId).HasColumnName("UserID");

            entity.HasOne(d => d.Tier).WithMany(p => p.UserLoyalties)
                .HasForeignKey(d => d.TierId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_UserLoyalty_LoyaltyTiers");

            entity.HasOne(d => d.User).WithMany(p => p.UserLoyalties)
                .HasForeignKey(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_UserLoyalty_Users");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}

