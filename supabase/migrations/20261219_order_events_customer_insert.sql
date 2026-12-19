-- Allow authenticated customers to append order events for their own orders.
-- Fixes live booking timeline writes when the client inserts "Order placed".
-- Safe to re-run.
drop policy if exists order_events_insert_customer on public.order_events;
create policy order_events_insert_customer on public.order_events
  for insert to authenticated with check (
    exists (
      select 1 from public.orders o
      where o.id = order_id and o.customer_id = auth.uid()
    )
  );
