-- Best sellers / featured products (admin-controlled).
-- Safe to re-run.

alter table public.products
  add column if not exists is_featured boolean not null default false,
  add column if not exists featured_rank integer;

create index if not exists products_featured_idx
  on public.products (is_featured, featured_rank)
  where is_featured;

-- Only needed when column-level grants are used. Harmless when not.
-- grant select, update (is_featured, featured_rank) on public.products to authenticated;
