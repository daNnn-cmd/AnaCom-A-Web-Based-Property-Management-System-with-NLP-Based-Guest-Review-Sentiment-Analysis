using System;
using System.Collections.Generic;

namespace AnaComsystem.Models;

public partial class Notification
{
    public int NotificationId { get; set; }

    public int RecipientUserId { get; set; }

    public int? ComplaintId { get; set; }

    public string NotificationType { get; set; } = null!;

    public string Message { get; set; } = null!;

    public bool IsRead { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime? ReadAt { get; set; }

    public virtual Complaint? Complaint { get; set; }

    public virtual User RecipientUser { get; set; } = null!;
}

