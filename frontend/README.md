# NEXORA Frontend Web Application — UX/UI Architecture & Setup Guide

The **NEXORA Frontend** is an enterprise-grade, theme-aware web application built with **React 18, Vite, TypeScript, Tailwind CSS, Recharts, Lucide Icons, and Axios**.

It provides dynamic plugin form generation, real-time live telemetry polling, role-aware dashboard layouts, theme-consistent input elements (`Button`, `Card`, `Input`, `Select`, `Modal`, `NoticeModal`), and sensitive data unmasking.

---

## 📐 Frontend Component Architecture Diagram

```mermaid
flowchart TD
    Main["React DOM Root (main.tsx)"] --> App["App Component"]
    
    subgraph ContextProviders ["Global Application State Providers"]
        App --> ThemeProv["ThemeProvider (Light/Dark CSS Engine)"]
        ThemeProv --> AuthProv["AuthProvider (JWT Session & RBAC)"]
    end

    subgraph RouterGuards ["Client-Side Protected Routing"]
        AuthProv --> Router["Browser Router"]
        Router --> LoginRoute["/login (LoginPage)"]
        Router --> RegisterRoute["/register (RegisterPage)"]
        Router --> Guard["ProtectedRoute Guard (hasPermission)"]
        
        Guard --> AppLayout["AppLayout (TopNav Header, Content Area, Footer)"]
        AppLayout --> AdminDash["/dashboard (AdminDashboard)"]
        AppLayout --> ManagerDash["/dashboard (ManagerDashboard)"]
        AppLayout --> UserDash["/dashboard (UserDashboard)"]
        AppLayout --> OrderSubmitPage["/submit-order (OrderSubmitPage)"]
        AppLayout --> OrderHistoryPage["/orders (OrderHistoryPage)"]
        AppLayout --> AnalyticsPage["/analytics (AnalyticsPage)"]
        AppLayout --> UserMgmtPage["/users (UserManagementPage)"]
        AppLayout --> GroupMgmtPage["/groups (GroupManagementPage)"]
        AppLayout --> ApiLogsPage["/api-logs (ApiLogsPage)"]
    end

    subgraph UIComponents ["Theme-Aware Design System"]
        OrderSubmitPage --> FormEngine["Dynamic Plugin Form Generator"]
        FormEngine --> CustomSelect["CustomSelect (Option Ban Engine)"]
        FormEngine --> ProductSelector["Visual Product Package Selector"]
        OrderHistoryPage --> MaskedValue["MaskedValue Component"]
        OrderHistoryPage --> OrderDetailModal["OrderDetailModal Component"]
        AppLayout --> ThemeToggle["ThemeToggle Switcher"]
        AppLayout --> NoticeModal["NoticeModal (Zero Native Alerts)"]
    end
```

---

## 🎨 Dual Theme Engine State Diagram

```mermaid
stateDiagram-v2
    [*] --> DarkTheme: Initial Launch (Default Obsidian Aesthetic)
    
    state DarkTheme {
        DarkBg: #0B0F19 Slate Obsidian Background
        DarkCards: #111827 Glass Cards & Slate Borders
        DarkSecondaryBtn: #1E293B Dark Container Fill
        DarkText: Slate 100 Typography
    }

    state LightTheme {
        LightBg: #F8FAFC Light Slate Background
        LightCards: #FFFFFF Crisp White Cards
        LightSecondaryBtn: #F1F5F9 Light Container Fill
        LightText: Slate 900 Typography
    }

    DarkTheme --> LightTheme: Click ThemeToggle (Sun Icon)
    LightTheme --> DarkTheme: Click ThemeToggle (Moon Icon)
    
    DarkTheme --> LocalStorage: Write 'dark' to nexora_theme
    LightTheme --> LocalStorage: Write 'light' to nexora_theme
```

---

## 🔒 Protected Route Authorization Flowchart

```mermaid
flowchart LR
    Navigation["User Requests Route"] --> TokenCheck{"Valid nexora_token in LocalStorage?"}
    TokenCheck -->|No| RedirectLogin["Redirect to /login"]
    TokenCheck -->|Yes| PermCheck{"User Role Has Required Permission?"}
    PermCheck -->|No| RedirectDashboard["Redirect to /dashboard"]
    PermCheck -->|Yes| RenderView["Render Page inside AppLayout"]
```

---

## 🛑 NoticeModal & Error Handling Flow (Zero Native Alerts Rule)

```mermaid
flowchart TD
    UserAction["User Action / Order Execution / API Call"] --> APICall["Axios Interceptor Request"]
    APICall --> APIResponse{"API Status Code"}
    
    APIResponse -->|200 / 201 Success| ProcessSuccess["Update State & Re-render View"]
    APIResponse -->|401 Session Expired| TriggerLogout["Clear LocalStorage & Redirect to /login"]
    APIResponse -->|403 / 409 / 422 / 500 Error| TriggerNotice["Open Branded NoticeModal Component"]
    
    TriggerNotice --> DisplayModal["Show Branded Error Header, Detailed Error Message & Dismiss Button"]
    DisplayModal --> UserDismiss["User Clicks Dismiss / Close"]
```

---

## 🛠 Project Structure

```text
frontend/
├── src/
│   ├── assets/             # Branding logos & visual assets
│   ├── components/         # Reusable UI component library:
│   │   ├── ui/             # Button, Card, Badge, Modal, NoticeModal, Input, Select
│   │   ├── MaskedValue.tsx # Masked data & unmask trigger component
│   │   └── ThemeToggle.tsx # Sun/Moon light/dark switcher
│   ├── context/            # AuthContext (RBAC) & ThemeContext (CSS Engine)
│   ├── features/           # Feature modules:
│   │   ├── analytics/      # Recharts visualizations & telemetry matrix
│   │   ├── auth/           # Login & Registration views
│   │   ├── dashboard/      # Admin, Manager, and User Dashboards
│   │   ├── groups/         # Group Management Page
│   │   ├── logs/           # Sanitized API Execution Logs
│   │   ├── orders/         # OrderSubmitPage, OrderHistoryPage, OrderDetailModal
│   │   ├── profile/        # User Profile view
│   │   └── users/          # User Management & Approvals Page
│   ├── layouts/            # AppLayout & TopNav header bar
│   ├── services/ & utils/  # Axios API client, masking helpers, formatters
│   ├── types/              # TypeScript interface definitions
│   ├── App.tsx             # Route guards & declarations
│   ├── index.css           # Global CSS variables & Tailwind directives
│   └── main.tsx            # React DOM mounting root
├── .env.example
├── index.html
├── package.json
├── tailwind.config.js
└── vite.config.ts
```

---

## 🚀 How to Run Frontend

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment Variables**:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

3. **Start Development Server**:
   ```bash
   npm run dev
   ```

4. **Build Production Bundle**:
   ```bash
   npm run build
   ```
