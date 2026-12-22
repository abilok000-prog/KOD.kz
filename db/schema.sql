-- Қайта іске қосуға қауіпсіз (idempotent)
create table if not exists products (
  id text primary key check (id in ('tee','hoodie','tote')),
  price integer check (price is null or price between 0 and 10000000),  -- null = бағасы әлі енгізілмеген
  updated_at timestamptz not null default now()
);
insert into products (id, price) values ('tee', 9000), ('hoodie', 15000), ('tote', null) on conflict (id) do nothing;

create table if not exists orders (
  id bigint generated always as identity (start with 1001) primary key,
  request_id uuid not null unique,
  access_key text not null unique,
  customer_name text not null,
  phone text not null,
  comment text not null default '',
  lang text not null check (lang in ('kk','ru')),
  total integer not null,
  has_unpriced boolean not null default false,
  status text not null default 'new' check (status in ('new','confirmed','printing','done','cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists orders_created_idx on orders (created_at desc);

create table if not exists order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders(id) on delete cascade,
  position integer not null,
  product text not null references products(id),
  color text not null,
  size text not null,
  qty integer not null check (qty between 1 and 100),
  unit_price integer,
  texts text[] not null default '{}'
);
create index if not exists order_items_order_idx on order_items (order_id);

-- Макет (mockup) пен өндірістік PNG (print) бөлек жазба болып сақталады
create table if not exists order_files (
  id uuid primary key,
  item_id bigint references order_items(id) on delete cascade,
  kind text not null check (kind in ('mockup','print')),
  side text not null check (side in ('front','back')),
  width integer not null,
  height integer not null,
  bytes bytea not null,
  created_at timestamptz not null default now()
);
create index if not exists order_files_item_idx on order_files (item_id);
create index if not exists order_files_orphan_idx on order_files (created_at) where item_id is null;

create table if not exists ai_runs (
  id uuid primary key,
  prompt text not null,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create table if not exists ai_slots (
  run_id uuid not null references ai_runs(id) on delete cascade,
  slot integer not null check (slot between 0 and 29),
  attempts integer not null default 1,
  status text not null default 'running' check (status in ('running','done','failed')),
  updated_at timestamptz not null default now(),
  primary key (run_id, slot)
);

create table if not exists rate_limits (
  key text primary key,
  count integer not null,
  expires_at timestamptz not null
);
