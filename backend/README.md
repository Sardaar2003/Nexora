# NEXORA Backend API — Architecture & Implementation Guide

The **NEXORA Backend** is an enterprise-grade REST API built with **Node.js, Express, TypeScript, and MongoDB (Mongoose)**. It features role-based access control (RBAC), modular order execution plugins, automated sensitive data masking, duplicate order single execution enforcement, dynamic CSV reporting, rate-limiting, full-coverage server console print logging, and audited data unmasking.

---

## 📐 Backend System Architecture Diagram

```mermaid
flowchart TD
    Client["Frontend Client / REST Consumer"] -->|JWT Bearer Token| AuthMiddleware["Auth Middleware (authenticateToken)"]
    AuthMiddleware --> SingleActiveSessionCheck["Single Active Session Check (tokenVersion)"]
    SingleActiveSessionCheck --> RBACMiddleware["RBAC Middleware (hasPermission)"]
    RBACMiddleware --> Router["Express Router"]

    subgraph Controllers ["Controllers Layer"]
        Router --> AuthCtrl["AuthController"]
        Router --> UserCtrl["UserController"]
        Router --> GroupCtrl["GroupController"]
        Router --> OrderCtrl["OrderController"]
        Router --> OrderTypeCtrl["OrderTypeController"]
        Router --> AnalyticsCtrl["AnalyticsController"]
        Router --> ApiLogCtrl["ApiLogController"]
    end

    subgraph CoreServices ["Core Services & Business Logic"]
        OrderCtrl --> OrderService["OrderService"]
        OrderService --> DuplicateChecker["Single Execution Duplicate Checker"]
        OrderService --> PluginRegistry["Order Plugin Registry"]
        PluginRegistry --> PluginImportSale["TYPE_IMPORT_SALE Plugin"]
        
        OrderService --> MaskingUtil["Masking Utility (maskSensitiveObject)"]
        UserCtrl --> UserService["UserService (Hard MongoDB Deletion)"]
        GroupCtrl --> GroupService["GroupService (Hard MongoDB Deletion)"]
        AnalyticsCtrl --> AnalyticsService["AnalyticsService (Live Telemetry)"]
        OrderTypeCtrl --> PluginConfigModel["PluginConfig Service (Form & Catalog Overrides)"]
    end

    subgraph UpstreamProxy ["External Integration Gateway"]
        PluginImportSale -->|HTTPS Proxy Post| GatewayAPI["XML-Proxy Gateway (api.boilfrog.com)"]
    end

    subgraph MongoDBStorage ["MongoDB Database Collections"]
        OrderService --> MongoOrders[("orders collection")]
        OrderService --> MongoApiLogs[("api_logs collection")]
        OrderCtrl --> MongoAuditLogs[("audit_logs collection")]
        UserService --> MongoUsers[("users collection")]
        GroupService --> MongoGroups[("groups collection")]
        OrderTypeCtrl --> MongoPluginConfigs[("plugin_configs collection")]
    end
```

---

## 🔄 Order Execution & Duplicate Violation Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    participant Client as Frontend User
    participant API as Order Controller (/api/orders)
    participant Service as OrderService
    participant DupCheck as Duplicate Rule Engine
    participant Plugin as Order Plugin (TYPE_IMPORT_SALE)
    participant Gateway as External Gateway API
    participant DB as MongoDB

    Client->>API: POST /api/orders (OrderType + Payload + CustomerRef)
    API->>Service: submitOrder(user, orderType, payload, customerRef)
    
    Service->>DupCheck: Check Single Product Execution Rule (Email + PRODID / Payment + PRODID / Tracking UUID)
    alt Duplicate Execution Found in DB
        DupCheck-->>Service: Match Found (Existing Executed Order)
        Service->>DB: Save Order Record (status: VIOLATED, amount: 0)
        Service->>DB: Write Sanitized ApiLog (httpStatus: 409, status: VIOLATED)
        Service-->>API: Return Violated Order Object
        API-->>Client: 201 Created (Status: VIOLATED - Blocked Before Gateway API)
    else Unique Execution Request
        Service->>Plugin: validate(payload)
        alt Validation Fails
            Plugin-->>Service: Schema Errors (Luhn / ABA Checksum)
            Service-->>API: Throw AppError 422
            API-->>Client: 422 Unprocessable Entity
        else Validation Passes
            Service->>DB: Create Initial Order (status: SUBMITTED)
            Service->>Plugin: execute(context)
            Plugin->>Gateway: POST Payload to Gateway Endpoint
            Gateway-->>Plugin: HTTP Gateway Response (attributes, requestId, result)
            Plugin-->>Service: ExecutionResult (SUCCESS / DECLINED / FAILED)
            Service->>DB: Update Order (status, gatewayAttributes, rawResponse)
            Service->>DB: Write Sanitized ApiLog (requestId, durationMs, httpStatus)
            Service-->>API: Return Executed Order Object
            API-->>Client: 201 Created (Order Execution Details)
        end
    end
```

---

## 🔑 Security & Operational Rules

1. **Role-Based Access Control (RBAC)**:
   - **`ADMIN`**: Full global access, user registration approvals, role assignments, group management, product catalog customization, field visibility toggles, CSV report exports, and audited data unmasking.
   - **`MANAGER`**: Restricted to assigned group members, group order execution histories, and group CSV report exports.
   - **`USER`**: Restricted to personal order submission and personal history viewing. CSV export is strictly **blocked** (HTTP 403 Forbidden).
2. **Per-Product Package Single Execution Duplicate Policy**:
   - The engine checks customer email + product package ID (`PRODID`), payment account + product package ID, and tracking correlation UUID before making any external API call.
   - Duplicate attempts are immediately classified as **`VIOLATED`** and stored in MongoDB with 0 execution amount, preventing double charges.
3. **Hard MongoDB Document Deletion**:
   - Deletions for Users (`User.findByIdAndDelete`), Groups (`Group.findByIdAndDelete`), and Orders (`Order.findOneAndDelete`) permanently remove documents from the database.
   - Formatted warning logs (`💥 [USER DELETED FROM DATABASE]`) are printed to the server terminal console.
4. **Single Active Session Enforcement**:
   - `tokenVersion` counter on user model invalidates previous JWT tokens upon new logins on another tab or device.

---

## 🛠 Project Structure

```text
backend/
├── src/
│   ├── config/             # DB connection & environment parsing
│   ├── controllers/        # Express route controllers (Auth, User, Group, Order, OrderType, Analytics)
│   ├── middleware/         # Auth, RBAC, Audit Logger, Rate Limiter, Error Handler
│   ├── models/             # Mongoose Schemas (User, Group, Order, ApiLog, AuditLog, PluginConfig)
│   ├── orderTypes/         # Plugin Registry & TYPE_IMPORT_SALE Gateway Proxy Implementation
│   ├── routes/             # Express API routes
│   ├── services/           # Business logic, Duplicate Checker, CSV Exporter, Aggregations
│   ├── utils/              # Masking utility, Logger, AppError
│   ├── seeds/              # Seed script (npm run seed)
│   └── app.ts / server.ts  # Express application entry
├── tests/                  # Automated test suites
├── .env.example
├── package.json
└── tsconfig.json
```

---

## 📡 API Endpoints Reference

| Method | Endpoint | Description | Required Permission / Role |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Authenticate user & receive JWT token | Public |
| `POST` | `/api/auth/register` | Submit new account registration request | Public |
| `GET` | `/api/auth/profile` | Get active user profile & session info | Authenticated |
| `GET` | `/api/orders` | List order execution history (role-scoped) | `orders:view:self` |
| `POST` | `/api/orders` | Submit new order execution request | `orders:create` |
| `GET` | `/api/orders/export/csv` | Download order history CSV report | `ADMIN` or `MANAGER` |
| `GET` | `/api/orders/:id` | Inspect order details & status history | `orders:view:self` |
| `DELETE` | `/api/orders/:id` | Permanently delete order from MongoDB | `orders:delete` (Admin) |
| `POST` | `/api/orders/:id/retry` | Retry failed order execution | `orders:retry` |
| `GET` | `/api/orders/:id/unmask` | View original unmasked sensitive payload | `sensitive:view_original` |
| `GET` | `/api/analytics/dashboard` | Get real-time live telemetry metrics | `dashboard:view:self` |
| `GET` | `/api/users` | List system users & pending approval requests | `users:manage` |
| `POST` | `/api/users` | Create new system user | `users:manage` |
| `PATCH` | `/api/users/:id/status` | Update user status (ACTIVE / DISABLED) | `users:manage` |
| `PATCH` | `/api/users/:id/role` | Update user role (ADMIN / MANAGER / USER) | `users:manage` |
| `DELETE` | `/api/users/:id` | Permanently delete user from MongoDB | `users:manage` |
| `GET` | `/api/groups` | List group structures & assigned members | Authenticated |
| `POST` | `/api/groups` | Create new operational group | `groups:manage` |
| `DELETE` | `/api/groups/:id` | Permanently delete group from MongoDB | `groups:manage` |
| `GET` | `/api/order-types` | List order plugin schemas & configurations | Authenticated |
| `PATCH` | `/api/order-types/:typeId/fields` | Update admin field rules & product catalog | `ADMIN` |
| `GET` | `/api/apilogs` | View sanitized API execution log history | `api_logs:view` |

---

## 🚀 How to Run Backend

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment Variables**:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

3. **Reset & Seed Database**:
   ```bash
   npm run seed
   ```

4. **Start Development Server**:
   ```bash
   npm run dev
   ```

5. **Build Production Bundle**:
   ```bash
   npm run build
   ```
