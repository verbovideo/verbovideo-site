CREATE SCHEMA IF NOT EXISTS vv_site;
CREATE TABLE IF NOT EXISTS vv_site.settings (id boolean PRIMARY KEY DEFAULT true CHECK(id), value jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS vv_site.customers (id uuid PRIMARY KEY, name text NOT NULL, email text NOT NULL, company text NOT NULL, whatsapp text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS vv_site.orders (
 id uuid PRIMARY KEY, number bigserial UNIQUE, customer_id uuid NOT NULL REFERENCES vv_site.customers,
 idempotency_key text NOT NULL UNIQUE, request_hash text NOT NULL, access_hash text NOT NULL, access_expires timestamptz NOT NULL,
 plan text NOT NULL, total_cents integer NOT NULL CHECK(total_cents>0), payment_status text NOT NULL DEFAULT 'pending',
 mp_id text UNIQUE, checkout_url text, payment_requested_at timestamptz, capacity_day date NOT NULL, capacity_reserved boolean NOT NULL DEFAULT true,
 expires_at timestamptz NOT NULL, quote jsonb NOT NULL, attribution jsonb NOT NULL DEFAULT '{}',
 terms_version text NOT NULL, accepted_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS vv_site.videos (
 id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES vv_site.orders, position integer NOT NULL,
 extra_mascots integer NOT NULL CHECK(extra_mascots>=0), status text NOT NULL DEFAULT 'briefing_received',
 adjustments_used integer NOT NULL DEFAULT 0 CHECK(adjustments_used BETWEEN 0 AND 5),
 due_at timestamptz, current_version uuid, UNIQUE(order_id,position)
);
CREATE TABLE IF NOT EXISTS vv_site.briefings (video_id uuid PRIMARY KEY REFERENCES vv_site.videos, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS vv_site.materials (id uuid PRIMARY KEY, video_id uuid NOT NULL REFERENCES vv_site.videos, object_key text NOT NULL UNIQUE, name text NOT NULL, mime text NOT NULL, bytes integer NOT NULL CHECK(bytes>0), kind text NOT NULL CHECK(kind IN ('material','mascot','script','version','final')), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS vv_site.versions (id uuid PRIMARY KEY, video_id uuid NOT NULL REFERENCES vv_site.videos, material_id uuid NOT NULL REFERENCES vv_site.materials, version integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(video_id,version));
CREATE TABLE IF NOT EXISTS vv_site.approvals (id uuid PRIMARY KEY, video_id uuid NOT NULL REFERENCES vv_site.videos, version_id uuid REFERENCES vv_site.versions, material_id uuid REFERENCES vv_site.materials, kind text NOT NULL, channel text NOT NULL, note text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS one_version_approval ON vv_site.approvals(version_id) WHERE version_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS vv_site.adjustments (id uuid PRIMARY KEY, video_id uuid NOT NULL REFERENCES vv_site.videos, version_id uuid NOT NULL REFERENCES vv_site.versions, request_key text NOT NULL UNIQUE, description text NOT NULL, in_scope boolean NOT NULL, decision text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS vv_site.payments (order_id uuid PRIMARY KEY REFERENCES vv_site.orders, provider_id text NOT NULL UNIQUE, status text NOT NULL, paid_cents integer NOT NULL DEFAULT 0, net_cents integer, fee_cents integer, provider_updated_at timestamptz NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS vv_site.payment_history (id bigserial PRIMARY KEY, order_id uuid NOT NULL REFERENCES vv_site.orders, event_key text NOT NULL UNIQUE, status text NOT NULL, provider_updated_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS vv_site.status_history (id bigserial PRIMARY KEY, order_id uuid NOT NULL REFERENCES vv_site.orders, video_id uuid REFERENCES vv_site.videos, status text NOT NULL, note text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS vv_site.capacity (day date PRIMARY KEY, limit_count integer NOT NULL CHECK(limit_count>=0));
CREATE TABLE IF NOT EXISTS vv_site.notifications (id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES vv_site.orders, event_key text NOT NULL UNIQUE, subject text NOT NULL, message text NOT NULL, state text NOT NULL DEFAULT 'pending', attempts integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz);
CREATE TABLE IF NOT EXISTS vv_site.admin_users (id uuid PRIMARY KEY, email text NOT NULL UNIQUE, password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('owner','producer')), active boolean NOT NULL DEFAULT true);
CREATE TABLE IF NOT EXISTS vv_site.sessions (token_hash text PRIMARY KEY, admin_id uuid NOT NULL REFERENCES vv_site.admin_users, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS vv_site.audit (id bigserial PRIMARY KEY, actor text NOT NULL, action text NOT NULL, entity_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS vv_site.rate_limits (key text PRIMARY KEY, count integer NOT NULL, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS vv_site.conversions (order_id uuid PRIMARY KEY REFERENCES vv_site.orders, claimed_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS orders_created ON vv_site.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS orders_capacity ON vv_site.orders(capacity_day) WHERE capacity_reserved;
CREATE INDEX IF NOT EXISTS videos_order ON vv_site.videos(order_id);
CREATE INDEX IF NOT EXISTS notifications_pending ON vv_site.notifications(state,created_at);
ALTER TABLE vv_site.orders ADD COLUMN IF NOT EXISTS payment_requested_at timestamptz;
