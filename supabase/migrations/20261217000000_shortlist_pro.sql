create table public.shortlist_billing (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id text not null unique,
  checkout_attempt uuid not null default gen_random_uuid(),
  checkout_session text
);

create table public.shortlist_reviews (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  summary jsonb not null
);
create index shortlist_reviews_owner_date on public.shortlist_reviews (user_id, created_at desc);

alter table public.shortlist_billing enable row level security;
alter table public.shortlist_reviews enable row level security;
revoke all on public.shortlist_billing, public.shortlist_reviews from public, anon, authenticated;
grant select, insert, update on public.shortlist_billing to service_role;
grant select, insert, delete on public.shortlist_reviews to service_role;

create function public.shortlist_save_review(owner uuid, review_id uuid, review_summary jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(owner::text, 0));
  if exists (select 1 from public.shortlist_reviews where id = review_id and user_id = owner) then
    return;
  end if;
  if (select count(*) from public.shortlist_reviews where user_id = owner) >= 100 then
    raise exception 'Review history is full';
  end if;
  insert into public.shortlist_reviews (id, user_id, summary)
  values (review_id, owner, review_summary);
end;
$$;
revoke all on function public.shortlist_save_review(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.shortlist_save_review(uuid, uuid, jsonb) to service_role;
