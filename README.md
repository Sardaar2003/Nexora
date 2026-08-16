# NEXORA Portal — Enterprise Order Management & Operational Telemetry Platform

NEXORA Portal is an enterprise-grade, modular, role-aware web application for executing multi-type financial and operational orders, managing user groups, tracking real-time telemetry metrics, and protecting sensitive customer data through server-enforced masking and audited unmasking.

---

## 📐 Overall System Architecture Diagram

```mermaid
graph TB
    subgraph FrontendApp ["Frontend Web Application (Vite + React 18 + Tailwind)"]
        ThemeEngine["Theme Engine (Light & Dark Mode)"]
        OrderForms["Modular Plugin Order Form Generator"]
        VisualProductSelector["Visual Product Package Selector"]
        NoticeModalComp["Branded NoticeModal (Zero Native Alerts)"]
        Dashboards["Role-Aware Dashboards (Admin / Manager / User)"]
    end

    subgraph BackendAPI ["Backend Service (Node.js + Express + TypeScript)"]
        JWTAuth["JWT Auth & Single Active Session Guard"]
        RBAC["Role-Based Access Control (RBAC)"]
        DuplicateEngine["Single Execution Per Product Package Policy Engine"]
        OrderRegistry["Order Plugin Registry (TYPE_IMPORT_SALE)"]
        MaskingEngine["Sensitive Data Masking Utility"]
        CSVExporter["Dynamic Order Schema CSV Exporter"]
        ConsoleLogger["Full-Coverage Server Console Print Logger"]
    end

    subgraph ExternalGateway ["Upstream Integration Gateway"]
        XMLProxy["XML-Proxy Order Gateway (api.boilfrog.com)"]
    end

    subgraph MongoDBDatabase ["MongoDB Database Collections"]
        DBUsers[("users")]
        DBGroups[("groups")]
        DBOrders[("orders")]
        DBApiLogs[("api_logs")]
        DBAuditLogs[("audit_logs")]
        DBPluginConfig[("plugin_configs")]
    end

    ThemeEngine -->|Theme Contract| OrderForms
    OrderForms -->|REST API / Bearer Token| JWTAuth
    JWTAuth --> RBAC
    RBAC --> DuplicateEngine
    DuplicateEngine -->|If Unique| OrderRegistry
    OrderRegistry -->|HTTPS Proxy POST| XMLProxy
    OrderRegistry -->|Store Masked DTO| DBOrders
    JWTAuth -->|Audit Trail| DBAuditLogs
    OrderRegistry -->|Write API Log| DBApiLogs
```

---

## 📚 Dedicated Architecture & Implementation Guides

- 📄 [**Backend Architecture & API Guide (`backend/README.md`)**](backend/README.md): Detailed backend Mermaid flowcharts, duplicate policy sequence diagrams, database schemas, RBAC matrix, and complete API reference.
- 📄 [**Frontend UX/UI & State Architecture Guide (`frontend/README.md`)**](frontend/README.md): Detailed frontend Mermaid component diagrams, theme engine state machine, protected routing guard flow, NoticeModal error architecture, and setup instructions.

---

## 🌟 Key System Capabilities

- **Modular Order Plugin Architecture**: Pluggable order type plugins (`IOrderPlugin`) with schema validation (Luhn check, ABA routing checksum), payload transformation, and external gateway execution.
- **Single Product Package Duplicate Violation Policy**: Per-product single execution enforcement (`OrderService.submitOrder`). Same customer/card can buy different product packages (`HLTH` vs `PROT`), but cannot execute the same product package twice (`VIOLATED` status blocked before hitting external gateway).
- **Hard MongoDB Document Deletion**: Permanent document removal for Users (`User.findByIdAndDelete`), Groups (`Group.findByIdAndDelete`), and Orders (`Order.findOneAndDelete`) with formatted terminal console logging (`💥 [USER DELETED FROM DATABASE]`).
- **Dynamic CSV Schema Exporter**: Order-type-specific CSV export endpoint (`/api/orders/export/csv`) that dynamically extracts schema fields per project type and gateway attributes. Restricted to `ADMIN` and `MANAGER` roles only.
- **Full-Coverage Debug Print Logging**: High-visibility terminal console logs for authentication, order executions, product duplicate violations, user status changes, group manager assignments, admin field configurations, and hard database purges.
- **Zero Browser Native Alerts Rule**: Custom branded `NoticeModal.tsx` popup handles all feature errors and status notifications smoothly.
- **Dual Light / Dark Theme Support**: Theme-aware styling across all components, input elements, cards, and form action buttons (`Button.tsx`).

---

## 🔑 Pre-configured Seed Credentials

| Role | Email | Password | Scope |
| :--- | :--- | :--- | :--- |
| **Primary Admin** | `admin@nexora.com` | `Admin@123456` | Global System Access |

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js >= v20
- MongoDB 7.0 (or local MongoDB service)

### 1. Start Backend API & Seed Database
```bash
cd backend
npm install
npm run seed
npm run dev
```

### 2. Start Frontend Application
```bash
cd ../frontend
npm install
npm run dev
```

### 3. Run Production Verification Builds
```bash
# Verify Backend
cd ../backend
npm run build

# Verify Frontend
cd ../frontend
npm run build
```
