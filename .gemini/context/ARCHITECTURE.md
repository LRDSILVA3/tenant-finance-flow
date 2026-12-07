# Architectural Context

## Overview
A financial management, POS, CRM, and e-commerce-ready multi-tenant system where each 'Client' represents a tenant. Users can switch between clients to manage their respective operations.

> **Active Backend Migration (`feat/node-backend-migration`)**: Transitioning from Supabase BaaS to a dedicated Node.js backend repository (`C:\Projects\tenant-finance-backend`) standardized on the FarmFlow server stack (**Node.js 20 + Express + TypeORM + PostgreSQL 15 + WebSockets + Docker Compose + Nginx Alpine Proxy**, running on ports `:3001` frontend / `:3334` API alongside FarmFlow on `192.168.1.24`). Frontend HTTP/WS communication is centralized in `src/services/api.ts` using `Authorization: Bearer <token>` and `X-Client-Id` tenant isolation.
>
> **Omnichannel E-commerce & Mobile App Architecture**:
> - **Backend (`tenant-finance-backend`)**: `store_*` schema (`1792000000000-CreateEcommerceStoreSchema.ts`), merchant Store Builder API (`/api/store/*`, `/api/uploads/store`), public Hub/Storefront/Checkout/Tracking API (`/api/public/stores`, `/api/public/store/:slug/*`), and live WebSocket channels (`store_orders:<clientId>` and `store_order:<trackingToken>`).
> - **Web Storefront & ERP (`tenant-finance-flow`)**: ERP Store Manager (`src/components/store/StoreManager.tsx` + Realtime Kanban) and public mobile-first routes `/loja/:slug` (`PublicStore.tsx`) & `/loja/:slug/pedido/:trackingToken` (`PublicOrderTracking.tsx`) with variant grouping (`src/utils/storefrontGrouping.ts`).
> - **Mobile App (`C:\Projects\tenant-finance-app`)**: React Native + Expo TypeScript app sharing the same public API, supporting both **Multi-Store Hub Mode** (iFood-style) and **White-Label Mode** (`EXPO_PUBLIC_STORE_SLUG`).

## Key Modules
- **FinanceContext**: The central nervous system. Manages clients, categories, transactions, collaborators, and settings.
- **Subscription Engine**: (Planned) Controls feature access based on the client's active plan.
- **Admin Module**: (Planned) System-level access to manage plans, global settings, and oversee all tenants.

## Subscription Model
- **Plans**: Defined by a set of features (e.g., "Basic", "Intermediário", "Avançado").
- **Features**: Granular flags (e.g., `payment_methods`, `commissions`, `advanced_reports`).
- **Trial**: Configurable trial period (x months) per plan.
- **Admin Access**: Global role to manage the platform infrastructure and support clients.

## Data Flow
1. User interacts with UI components.
2. Components call methods from `useFinance`.
3. `FinanceContext` performs Supabase operations and updates local state.
4. UI reacts to state changes via React Query or local state updates.

## Invoicing & Pay-as-you-go Integration (Asaas & Pagar.me)
- **NFS-e Emission**: Integrates Asaas API (v3) to manage automated/manual invoice emission. Uses Supabase Edge Functions:
  - `manage-asaas-invoices`: Handles tenant invoice emission (sales), cancellation, and status sync.
  - `asaas-webhook`: Listens to Asaas webhook events (`INVOICE_AUTHORIZED`, `INVOICE_ERROR`, etc.) to update database in real-time.
  - `pagarme-webhook`: Updated to trigger platform level invoice emission on plan payment (Scenario A), and to calculate/add invoice usage adjustments on `invoice.created` event (Scenario B).
- **Usage Billing (Pay-as-you-go)**: Quotas and fees per invoice emission are defined in the plan features JSONB (`free_invoices`, `invoice_fee`). The system counts authorized, unbilled invoices at cycle end and adds extra charge items to the next Pagar.me subscription invoice.

## Strategic Capabilities (6 Pilares de Expansão)
- **Painel de Comissões (`CommissionManager.tsx` & `commissionSettlementService.ts`)**: Módulo unificado em Relatórios para apuração por colaborador e liquidação contábil. Mantém persistência rastreável em `commission_settlements` e gera lançamentos de despesa em `transactions` com categoria Comissões. Emite recibo profissional de liquidação com assinaturas (`CommissionReceiptDialog.tsx`).
- **Frente de Caixa Touch com Comandas & Crediário Próprio (`StorePos.tsx`)**:
  - *Modo Comandas*: Permite múltiplos atendimentos simultâneos em aberto com troca instantânea de abas, sem perda de itens ou descontos e com persistência resiliente em `localStorage` sob a chave `tf_pos_comandas_${clientId}`.
  - *Crediário Próprio*: Analisa em tempo real limite de crédito do CRM (`customer.creditLimit`) contra a dívida pendente acumulada em `transactions`. Se o limite for excedido, exibe alerta visual com opção de override manual por gerente. Converte venda em títulos parcelados em Contas a Receber.
- **Automação & Régua Ativa WhatsApp (`whatsappAutomationService.ts` & `WhatsAppAutomationView.tsx`)**: Motor de escaneamento de títulos a receber (réguas D-3, D-0, D+2) e agendamentos (D-1 24h antes). Interpola chave PIX e gera fila com ação direta via WhatsApp Web/Desktop e contingência Click-to-Chat (`wa.me`).
- **Pacote Contábil & Anexo de Comprovantes (`accountantPackageService.ts` & `TransactionDialog.tsx`)**:
  - *ZIP do Contador*: Compila DRE, Extrato Financeiro, Contas a Pagar/Receber, Posição de Estoque em CSV e Resumo Executivo em TXT, além de subpasta com imagens/PDFs de comprovantes anexados.
  - *Anexos nos Lançamentos*: Serialização não destrutiva `[ANEXO:data_or_url]` no campo `notes` das transações, permitindo upload Base64 direto no formulário e visualização com lightbox em desktop e mobile sem necessidade de migrações complexas.
- **PWA & Modo Kiosk Mobile**: Manifesto oficial (`manifest.webmanifest`), Service Worker com cache de casca offline (`sw.js`), tags `apple-mobile-web-app` e botão de instalação no `Header.tsx` ouvindo `beforeinstallprompt`. Vibração háptica tátil (`vibrateTouch`) em interações de alta frequência no PDV Touch.

## Product Identification, Variations, Color & Barcode Label Printing
- **Size & Variations (`size_or_variant`)**: Products have a dedicated `size_or_variant` column (e.g. `P`, `M`, `G`, `GG`, `38`, `40`, `Único`) alongside standard units of measure (`unit`: UN, KG, G, L, ML, PCT, CX, M, M², PAR). Quick presets in [ProductDialog.tsx](file:///c:/Users/User/Documents/Projects/tenant-finance-flow/src/components/inventory/ProductDialog.tsx) allow 1-click grade selection for fashion and apparel. Order items store a snapshot in `order_items.size_or_variant` preserving historical accuracy.
- **Product Color (`color`)**: Column `color TEXT` in `products` and `order_items`. Uses a hybrid free-typing and retail swatch palette popover ([colorUtils.ts](file:///c:/Users/User/Documents/Projects/tenant-finance-flow/src/utils/colorUtils.ts)) with 18 standard market shades. Displays visual color badges with hex swatches across Inventory, POS Touch catalog, cart items, order items, receipt tickets, and commercial PDF documents.
- **Barcode & Label Printing (`BarcodePrintDialog.tsx`)**: Vector SVG generation via `JsBarcode` supporting Code128 and EAN-13 standards. Supports thermal rolls (50x30mm, 60x40mm) and A4 label sheets (30 labels/page). Features direct browser printing (`window.print()`) with `@page` CSS and vector PDF generation via `jsPDF`. Integrated at both product row level and within ProductDialog, with built-in auto-generation of internal EAN barcodes.
- **Image Storage Architecture (`image_url`)**: A hybrid model handles product photography:
  - *Supabase Storage*: A dedicated public bucket `products` (`storage.buckets`) hosts compressed images uploaded under `${clientId}/${timestamp}_${productId}.webp`.
  - *Client-side WebP Compression* ([imageUpload.ts](file:///c:/Users/User/Documents/Projects/tenant-finance-flow/src/utils/imageUpload.ts)): Automatically resizes photos to max 800x800 and compresses them in the browser via Canvas (<80KB average), ensuring ultra-fast loads and low network latency.
  - *External URL Support*: Tenants can also paste direct CDN/supplier URLs without consuming storage quotas.
- **Typography & Layout Integrity (Line Clamp 2)**: Long item names across Touch POS ([StorePos.tsx](file:///c:/Users/User/Documents/Projects/tenant-finance-flow/src/components/pos/StorePos.tsx)) and Sales Orders ([Orders.tsx](file:///c:/Users/User/Documents/Projects/tenant-finance-flow/src/components/orders/Orders.tsx)) use `line-clamp-2 break-words leading-tight` with `title` tooltip attributes, completely replacing brittle 1-line truncation while preventing layout overflows.
- **Variant-Safe CSV Import & Tokenized Multi-Attribute Search Engine (`ProductImportDialog.tsx`, `Inventory.tsx`, `StorePos.tsx`)**:
  - *Variant Separation*: The CSV importer extracts size (`size_or_variant`) and color (`color`) from separate spreadsheet columns, as well as via regex from product names/descriptions. It strictly compares size and color against candidates; if either differs, it treats the record as a new variant rather than merging into an existing SKU record. It also maintains a `claimedProductIds` set to prevent multiple rows in the same spreadsheet from collapsing onto the same candidate.
  - *Tokenized Multi-Attribute Search*: Inventory and Touch POS use accent-normalized (`NFD`), tokenized multi-attribute search across Name, SKU, Category, Size/Variant, Color, Location, Supplier, and Description. This allows multi-term compound searches (e.g., `"2436 P Barolo"` or `"300 M verde"`) to match accurately regardless of word order or diacritics.
- **Separation of Payment Status and Method**: Previously, the value `'pending'` in `payment_method` was used to identify pending transactions. Now, transactions have a dedicated `status` column (`'paid' | 'pending'`), enabling unpaid transactions to have an associated payment method (e.g. `card` or `pix`). Only `'paid'` transactions affect current cash balances, while `'pending'` transactions represent accounts receivable/payable.
- **Date Parsing**: Supabase `date` columns must be parsed using `new Date(`${t.date}T00:00:00`)` to prevent UTC shifts that change the day by -1.
- **Collaborator Integration**: New collaborators must be returned as objects from the creation function to allow immediate UI selection.
- **Mobile Ergonomics & Multi-Viewport Layouts**: Layouts use a mobile-first responsive approach (`< md` for smartphones, `>= md` / `lg` for desktop). Bottom navigation (`Navigation.tsx`) is rendered on mobile with sticky elevation, with higher-level module categories accessed via a modern drawer (`Sheet`). Dense tabular views (Orders, OS, Inventory, Reports) utilize `overflow-x-auto` with min-width safety to preserve columnar layout without crushing cells on small viewports.
- **Business Segments & Simplified Profile Mode (`business_segment`)**:
  - *Modes*: Configurable per tenant: `'retail'` (Varejo & Loja de Roupas / Modo Simplificado), `'services'` (Prestador de Serviços & Agendamentos), `'repair'` (Oficina & Assistência Técnica) and `'full'` (Modo Completo / Avançado).
  - *Persistence*: Persisted in `clients.business_segment` with instant optimistic fallback in `localStorage` (`tf_business_segment_${clientId}`) for seamless multi-device persistence.
  - *Adaptive Navigation* ([Navigation.tsx](file:///c:/Users/User/Documents/Projects/tenant-finance-flow/src/components/layout/Navigation.tsx)): Hides irrelevant modules depending on the business segment (e.g. hides Ordem de Serviço and Agenda for clothing retail), while surfacing key shortcuts directly (e.g. Estoque in mobile bottom navigation bar).
  - *Dashboard Quick Actions Hub* ([Dashboard.tsx](file:///c:/Users/User/Documents/Projects/tenant-finance-flow/src/components/dashboard/Dashboard.tsx)): 6 Bento Grid cards providing instant 1-click access to Store POS, Stock with sizes/colors, Record Purchases/Expenses with suppliers, New Incomes, Customers/Credit Limit, and Suppliers.
  - *Supplier Payables Summary Widget*: Direct dashboard widget calculating pending vs paid supplier bills and breakdown per supplier with quick links to Accounts Payable.


