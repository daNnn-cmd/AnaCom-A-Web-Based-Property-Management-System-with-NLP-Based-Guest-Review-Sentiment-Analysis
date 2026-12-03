# AnaCom — Web-Based Property Management System with NLP Sentiment Analysis

**AnaCom** is a multi-tenant, full-stack Property Management System (PMS) for hotels and inns integrated with **BERT-based Natural Language Processing (NLP)** for automated sentiment polarity classification, profanity filtering, multi-label operational feedback categorization, and real-time incident notifications.

---

## Key Features

### Guest Experience
- **Property Discovery & Booking:** Browse hotels and inns, filter properties, inspect room types and availability, and complete reservations through a multi-step checkout wizard (*Customer Information → Payment Information → Booking Confirmed*).
- **In-Stay Feedback Submission:** Guests with active stays can submit QR-code or portal-based during-stay feedback with optional photo evidence across multilingual inputs.
- **Post-Stay Reviews & Loyalty Rewards:** Verified guests submit star ratings and reviews, earn loyalty points, and progress through reward tiers.

### Hotel Partner Portal (`/partner/*`)
- **Partner Overview Dashboard:** Interactive **Guest Sentiment Trends** and **Feedback Categories** charts that navigate directly to filtered sentiment and feedback triage views.
- **Properties & Room Management:** Manage property listings, cover/gallery photos, room categories, pricing, and individual room units (including archive/restore workflows).
- **Reservations & Front Desk Grid:** Interactive rates & availability grid, booking master roster, guest dossier inspection, printable vouchers, and live check-in/checkout processing.
- **In-Stay Feedback Triage & Live Notifications:** Tenant-isolated incident queue (`/partner/feedback`) and real-time notification center (`/partner/notifications`) supporting **Acknowledge** (`In Progress`) and **Mark Resolved** (`Resolved`) workflows.
- **AI Sentiment Intelligence:** Sentiment breakdown pie chart and Top 10 / All verified guest reviews filterable by Positive, Neutral, and Negative polarity.

### Platform Admin Portal (`/admin/*`)
- **Platform Overview:** Real-time revenue, active bookings, **Booking Volume**, **BERT Sentiment Polarity**, and **Automated Issue Categorization** charts with click-through navigation to filtered views.
- **Multi-Tenant Administration:** Manage properties, users (Guest, Partner, Admin), bookings, payments, loyalty tiers/members, and system security/audit logs.
- **BERT NLP Testing Laboratory (`/admin/nlp-tester`):** Interactive multilingual inference tester (English, Tagalog, Spanish, French, German, Japanese) with profanity sanitization, multi-label categorization, and a ground-truth model evaluation benchmark suite.

---

## Tech Stack

### Backend
- **Framework:** ASP.NET Core (`net8.0`)
- **Database & ORM:** SQL Server with Entity Framework Core `8.0.11`
- **NLP & ML:** `Microsoft.ML` (`3.0.1`) & `Microsoft.ML.OnnxRuntime` (`1.18.0`)
- **Security & Auth:** JWT Bearer Authentication (`Microsoft.AspNetCore.Authentication.JwtBearer`), `BCrypt.Net-Next`, `Otp.NET`
- **API Docs:** Swagger / Swashbuckle (`Swashbuckle.AspNetCore`)

### Frontend
- **Framework:** React `19.2` + Vite `8.1`
- **Routing:** `react-router` (`7.18`)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Charts & Icons:** Recharts (`3.10`), Lucide React, `qrcode.react`, Sonner toasts

---

## Project Structure

```text
AnaComsystem/
├── Controllers/          # REST API controllers (Auth, Bookings, Complaints/Feedback, Hotels, NLP, etc.)
├── Data/                 # ApplicationDbContext & EF Core entity configurations
├── DTOs/                 # Data transfer objects for requests and responses
├── Models/               # Domain models mapped to SQL Server tables
├── Services/             # Business logic, BERT NLP pipeline, translation, notifications & audit logs
├── wwwroot/              # Static assets & uploaded images
├── client/               # React + Vite frontend SPA
│   ├── public/           # Static hotel & branding assets
│   └── src/
│       ├── api/          # API client (anacomApi.js)
│       ├── components/   # Reusable UI modals, cards & partner availability grid
│       ├── pages/        # Guest, Partner, Admin, Auth & NLP Tester views
│       └── utils/        # Auth context, loyalty calculation, time formatting & helpers
├── Program.cs            # App startup, DI registration & middleware pipeline
├── appsettings.json      # Database connection, JWT, ML model & SMTP configuration
└── AnaComsystem.csproj   # .NET 8 project configuration
```

---

## Getting Started

### Prerequisites
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js](https://nodejs.org/) (v18+ recommended)
- SQL Server / SQL Server Express

### 1. Configure Application Settings
Update the connection string and environment settings in `appsettings.json` (or `appsettings.Development.json`) to point to your SQL Server instance:

```json
"ConnectionStrings": {
  "DefaultConnection": "Data Source=YOUR_SERVER\\SQLEXPRESS;Initial Catalog=AnaCom;Integrated Security=True;Trust Server Certificate=True"
}
```

### 2. Install Frontend Dependencies & Build
```bash
cd client
npm install
npm run build
```

> During `.NET` builds (`dotnet build`), MSBuild automatically runs `npm run build` inside `client/` if `client/dist/index.html` is not yet present.

### 3. Run the Backend & Application
From the repository root:

```bash
dotnet run --launch-profile https
```

The backend API and SPA host start at:
- **HTTPS:** `https://localhost:7038`
- **HTTP:** `http://localhost:5148`
- **Swagger UI (Development):** `https://localhost:7038/swagger`

### 4. Run Frontend Dev Server (Optional)
For hot-module reloading during frontend development, run in a separate terminal:

```bash
cd client
npm run dev
```

Vite runs on `http://localhost:5173` and proxies `/api` and `/swagger` requests to `http://localhost:5148`.
