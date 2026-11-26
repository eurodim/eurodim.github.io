-- EuroDim: database schema for Supabase (free tier). Run in Supabase SQL editor when ready.
-- Keeps bookings, clients and lockbox PINs on a secure server with row level security.
create extension if not exists btree_gist;

create table countries (code text primary key, flag text, name jsonb not null, active boolean default true);
create table cities (id text primary key, country text references countries(code), name jsonb not null, lat double precision, lng double precision, photo text, active boolean default true);
create table owners (id uuid primary key default gen_random_uuid(), name text not null, email text, phone text, commission_pct numeric default 15, user_id uuid references auth.users);

create table listings (
  id text primary key,
  status text not null default 'hidden' check (status in ('published','hidden')),
  demo boolean default false,
  type text, tier text, long_term boolean default false,
  country text references countries(code), city text references cities(id), owner_id uuid references owners(id),
  title jsonb, description jsonb, rules jsonb,
  rooms int, bedrooms int, bathrooms int, guests int, area numeric,
  price_night numeric not null, price_month numeric, cleaning_fee numeric default 0,
  discount_week numeric default 0, promo_pct numeric default 0, min_nights int default 1,
  photos jsonb default '[]', video text, amenities text[] default '{}',
  lat double precision, lng double precision, distance_center numeric,
  check_in time default '15:00', check_out time default '11:00', cancellation text default 'flexible',
  created_at timestamptz default now()
);
-- Private data: exact address and check-in instructions are only readable via the booking function below.
create table listing_private (listing_id text primary key references listings(id) on delete cascade, address text, instructions jsonb);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  listing_id text references listings(id),
  stay daterange not null,
  guests int, guest_name text, guest_email text, guest_phone text, messenger text,
  amount numeric, fee numeric, currency text default 'EUR',
  status text default 'pending' check (status in ('pending','confirmed','cancelled','done')),
  payment_ref text, created_at timestamptz default now(),
  -- double booking protection at database level
  exclude using gist (listing_id with =, stay with &&) where (status in ('pending','confirmed'))
);
create table blocked_dates (listing_id text references listings(id) on delete cascade, day date, primary key (listing_id, day));
create table lock_pins (booking_id uuid primary key references bookings(id) on delete cascade, pin text not null, visible_from timestamptz not null);

alter table listings enable row level security;
alter table listing_private enable row level security;
alter table bookings enable row level security;
alter table lock_pins enable row level security;
alter table countries enable row level security;
alter table cities enable row level security;

create policy "public read published" on listings for select using (status = 'published');
create policy "public read countries" on countries for select using (true);
create policy "public read cities" on cities for select using (true);
-- no public policies on listing_private, bookings, lock_pins: only the service role and the function below can read them

-- Guest gets address, instructions and PIN only with their booking code + email, and the PIN only 24h before check-in.
create or replace function guest_checkin(p_code text, p_email text)
returns table (address text, instructions jsonb, pin text) language sql security definer as $$
  select lp.address, lp.instructions,
         case when now() >= pn.visible_from and b.status = 'confirmed' then pn.pin end
  from bookings b
  join listing_private lp on lp.listing_id = b.listing_id
  left join lock_pins pn on pn.booking_id = b.id
  where b.code = p_code and lower(b.guest_email) = lower(p_email) and b.status = 'confirmed';
$$;
