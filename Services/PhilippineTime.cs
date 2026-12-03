namespace AnaComsystem.Services
{
    public static class PhilippineTime
    {
        private static readonly TimeZoneInfo Zone = 
            TimeZoneInfo.FindSystemTimeZoneById(OperatingSystem.IsWindows() ? "Singapore Standard Time" : "Asia/Manila");

        /// <summary>
        /// Current wall-clock time in Philippine Standard Time (UTC+8).
        /// </summary>
        public static DateTime Now => TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, Zone);

        public static TimeZoneInfo TimeZone => Zone;
    }
}

