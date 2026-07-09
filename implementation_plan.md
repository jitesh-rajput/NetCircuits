# Network Circuit Management - Implementation Plan

This document outlines the architecture, system design, and implementation plan for the Network Circuit Management application.

## User Review Required: Advanced Inventory Features (Phase 2.1)

Based on your new requirements, we are expanding the Inventory feature set. Please review the proposed approach below and click **Proceed** to authorize execution.

### 1. Comprehensive Forms (Nested Data)
The "Add/Edit Circuit" modal will be expanded to include tabs or sections for:
*   **General details** (ID, Type, Status, Bandwidth)
*   **Financial details** (Base Cost, Tax %, Currency, Billing Period)
*   **Commercial details** (Contract Type, Start/End Date, Coupa Number, Budget Ref)
*   **Backend Update**: The `CircuitSerializer` in Django will be rewritten to support *nested writable serialization*. This means a single POST/PUT request from the frontend will create/update the Circuit, its `CircuitFinancials`, and its `ContractDetails` simultaneously.

### 2. Multi-Field Advanced Search
*   We will introduce a "Filter" panel in the UI. Instead of just a single global search bar, users will be able to specifically search by `Vendor = X`, `Status = Y`, or `Circuit ID = Z`.
*   **Backend Update**: We will integrate `django-filter` to allow the REST API to handle complex query parameters (e.g., `/api/inventory/circuits/?status=Active&vendor__name=AT&T`).

### 3. Bulk Excel Upload
*   We will add an "Upload Excel" button next to "New Circuit".
*   **Backend Update**: We will create a new API endpoint (`/api/inventory/circuits/upload/`) using the `openpyxl` library to parse `.xlsx` files.
*   **Logic**: The backend will iterate through the rows, check if `circuit_id` already exists (to prevent duplicates), dynamically lookup `Vendor` and `Site` by name (creating them if they don't exist, or rejecting if strict mapping is preferred), and bulk create the circuits and their financials.

> [!IMPORTANT]
> **Open Question for Excel Upload**: When a user uploads an Excel file with a Vendor or Site name that *does not* exist in the database, should the system automatically create a new Vendor/Site, or should it throw an error and reject that row? (For now, I will assume it should dynamically create them to ensure smooth uploads, but let me know if you prefer strict rejection).

---

## Finalized System Design Decisions

1. **Invoice PDF Extraction Strategy**: We will defer this feature to the final stage of development. We will initially implement extraction using standard OCR models/libraries (e.g., Tesseract, pdfplumber). If OCR proves insufficient for the varied vendor formats, we will pivot to an AI provider.
2. **Authentication & AD Groups**: Authentication and group authorization will be handled via **LDAP**. We will use `django-auth-ldap` to map AD groups to Django permissions for controlling who can Add/Modify/Delete circuits.
3. **World Map Visualisation**: To accurately plot circuits on the map, we will store latitude and longitude directly on the specific `Site/Endpoint` level (A-End and B-End addresses), rather than at the generic `Location/City` level.
4. **Historical Coupa Tracking**: A separate `Contract/Coupa History` table will be created to maintain an infinite audit trail of past budgets and Coupa numbers linked to a circuit.
5. **Coupa Integration**: The application will actively integrate with the Coupa API to check invoice payment statuses, request statuses, and pull actual spend details.

## Proposed Architecture

*   **Frontend**: React JS, styled with Tailwind CSS.
*   **Backend**: Python with Django & Django REST Framework (DRF).
*   **Database**: PostgreSQL.
*   **Background Processing**: Celery workers utilizing Redis as the message broker (used for pulling Coupa API data and eventually OCR tasks). Flower for task monitoring.
*   **Web Server**: Gunicorn to serve the Django WSGI application.

## Database Schema (High-Level)

### 1. Core & Inventory Layer
*   `Location` (Region, Country, City) - *Removed Lat/Lng*
*   `Site` / `Endpoint` (Address, Lat, Lng, linked to Location)
*   `Vendor` (Name, Details)
*   `Circuit` (Single source of truth)
    *   *Fields*: Circuit ID, Type (MPLS, Internet, etc.), Status, Install Date, Cease Date, Bandwidth, Endpoints (A & B linking to Site/Endpoint), Last Mile Provider.
*   `CircuitFinancials` (Linked to Circuit)
    *   *Fields*: Base Cost, Tax %, Total Cost, Currency, Billing Period.
*   `ContractDetails` (Linked to Circuit - One to Many for history)
    *   *Fields*: Contract Type, Start/End Date, Coupa Number, Budget Ref, Spend Remaining, Is_Active.

### 2. Invoice Management Layer
*   `BillingAccount` (Linked to Vendor)
*   `Invoice` (Linked to Billing Account)
*   `InvoiceItem` (Extracted from PDF - Linked to Invoice and Circuit)
    *   *Fields*: Billed Amount, Discrepancy Flag (Boolean).

### 3. Order Tracking Layer
*   `CircuitOrder` (Linked to Circuit)
*   `OrderStep` (Status tracking: Quoting -> Vendor Selected -> Coupa Raised -> SOA Signed -> Delivery -> Cutover).

### 4. Risk & Savings Layer
*   `FinancialActivity` 
    *   *Fields*: Financial Year, Type (Risk/Increase or Savings/Cease), Amount, Reason.

## Proposed Implementation Phases

### Phase 1: Project Setup & Foundation
- Initialize Django backend, PostgreSQL, Celery, Redis, and Flower.
- Initialize React frontend with Tailwind CSS.
- Set up LDAP Authentication (`django-auth-ldap`).

### Phase 2: Inventory & Commercials (Feature 1)
- Build Location, Site, Vendor, Circuit, Financials, and Contract tracking models.
- Create REST APIs for CRUD operations.
- Build Frontend Inventory Dashboard.

### Phase 3: Analytics, Map & Coupa API (Features 3 & 5)
- Integrate Coupa API via Celery tasks to fetch spend/payment status.
- Aggregate data APIs for charts.
- Integrate Map library (Leaflet/Mapbox) to draw A-to-B endpoint lines based on Site lat/lng.

### Phase 4: Order Tracking & Cost/Risk (Features 4 & 5)
- Implement models for Order tracking and Risk/Savings logging.
- Build visual tracker in UI for Order steps.
- Automate Risk/Savings generation upon circuit upgrades or ceasations.

### Phase 5: Invoice Automation (Feature 2)
- Build Invoice and Billing Account models.
- Implement Celery task for PDF processing using OCR (falling back to AI if needed).
- Build Frontend Invoice Management screens (Awaiting, Validated, Paid).
