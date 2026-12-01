alter table public.jam_daily_closings
  add column if not exists inventory_applied_at timestamptz,
  add column if not exists inventory_snapshot jsonb not null default '{}'::jsonb,
  add column if not exists modified_at timestamptz,
  add column if not exists modified_by uuid,
  add column if not exists modification_count integer not null default 0;

drop function if exists public.jam_daily_closing_save(date,text,text,numeric,numeric,jsonb,text,boolean,numeric);

create or replace function public.jam_daily_closing_save(
  p_closing_date date,
  p_cashier_name text,
  p_cash_currency text,
  p_opening_fund numeric,
  p_withdrawals numeric,
  p_lines jsonb,
  p_notes text default null,
  p_finalize boolean default false,
  p_bcv_rate numeric default null,
  p_edit_closed boolean default false,
  p_edit_reason text default null
) returns jsonb
language plpgsql
security definer
set search_path to 'public','auth'
as $function$
declare
  b uuid;
  u uuid := auth.uid();
  c public.jam_daily_closings;
  v_number integer;
  v_mobile numeric(18,2):=0;
  v_zelle numeric(18,2):=0;
  v_binance numeric(18,2):=0;
  v_pos numeric(18,2):=0;
  v_cash numeric(18,2):=0;
  v_usdt numeric(18,2):=0;
  item jsonb;
  qty numeric;
  mobile numeric;
  zelle numeric;
  binance numeric;
  pos numeric;
  cash numeric;
  usdt numeric;
  description text;
  v_product uuid;
  v_warehouse uuid;
  v_new_snapshot jsonb := '{}'::jsonb;
  v_raw_snapshot jsonb := '{}'::jsonb;
  v_old_snapshot jsonb := '{}'::jsonb;
  v_sales_qty numeric(18,6) := 0;
  v_key text;
  v_delta numeric(18,6);
  v_balance public.jam_stock_balances;
  v_revision integer;
  v_before jsonb;
  v_after jsonb;
begin
  b:=public.jam_cash_require_role(true);
  if p_closing_date is null or p_cash_currency not in ('USD','VES') then raise exception 'Fecha o moneda de efectivo inválida'; end if;
  if coalesce(p_bcv_rate,0)<=0 then raise exception 'Debe registrar la tasa BCV del día'; end if;
  if coalesce(p_opening_fund,0)<0 or coalesce(p_withdrawals,0)<0 then raise exception 'El fondo y los retiros no pueden ser negativos'; end if;
  if nullif(trim(p_cashier_name),'') is null then raise exception 'Indique el cajero responsable'; end if;
  if p_lines is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)=0 then raise exception 'El detalle debe contener al menos un producto'; end if;
  if p_edit_closed and (not p_finalize or nullif(trim(p_edit_reason),'') is null) then
    raise exception 'Para modificar un cierre indique el motivo y vuelva a finalizarlo';
  end if;

  for item in select value from jsonb_array_elements(p_lines) loop
    description:=trim(coalesce(item->>'description',''));
    if description='' then raise exception 'Cada fila necesita un producto'; end if;
    qty:=coalesce(nullif(item->>'quantity','')::numeric,0);
    mobile:=coalesce(nullif(item->>'mobile','')::numeric,0);
    zelle:=coalesce(nullif(item->>'zelle','')::numeric,0);
    binance:=coalesce(nullif(item->>'binance','')::numeric,0);
    pos:=coalesce(nullif(item->>'pos','')::numeric,0);
    cash:=coalesce(nullif(item->>'cash','')::numeric,0);
    usdt:=coalesce(nullif(item->>'usdt','')::numeric,0);
    if qty<=0 or mobile<0 or zelle<0 or binance<0 or pos<0 or cash<0 or usdt<0 then raise exception 'Cantidad e importes inválidos en la fila: %',description; end if;
    v_product:=nullif(item->>'product_id','')::uuid;
    if v_product is null then
      select p.id into v_product from public.jam_products p
      where p.business_id=b and p.active and lower(trim(p.name))=lower(description)
      order by p.created_at limit 1;
    end if;
    if v_product is null or not exists(select 1 from public.jam_products p where p.id=v_product and p.business_id=b and p.active) then
      raise exception 'Selecciona un producto activo del inventario para: %',description;
    end if;
    v_raw_snapshot:=jsonb_set(
      v_raw_snapshot,
      array[v_product::text],
      to_jsonb(coalesce((v_raw_snapshot->>v_product::text)::numeric,0)+qty),
      true
    );
    v_mobile:=v_mobile+mobile; v_zelle:=v_zelle+zelle; v_binance:=v_binance+binance;
    v_pos:=v_pos+pos; v_cash:=v_cash+cash; v_usdt:=v_usdt+usdt;
  end loop;

  perform pg_advisory_xact_lock(hashtext(b::text),hashtext(p_closing_date::text));
  select * into c from public.jam_daily_closings where business_id=b and closing_date=p_closing_date for update;

  if found then
    if c.status='closed' and not p_edit_closed then raise exception 'Este cierre está cerrado. Usa Modificar cierre para editarlo'; end if;
    if c.status<>'closed' and p_edit_closed then raise exception 'Solo puedes usar Modificar cierre en un cierre finalizado'; end if;
    if c.status='closed' then
      v_before:=to_jsonb(c);
      v_old_snapshot:=coalesce(c.inventory_snapshot,'{}'::jsonb);
    end if;
    update public.jam_daily_closings set
      cashier_name=trim(p_cashier_name),cash_currency=p_cash_currency,opening_fund=p_opening_fund,withdrawals=p_withdrawals,
      lines=p_lines,total_mobile=v_mobile,total_pos=v_pos,total_cash=v_cash,total_usdt=v_usdt,
      total_zelle=v_zelle,total_binance=v_binance,bcv_rate=p_bcv_rate,
      notes=nullif(trim(p_notes),''),updated_at=now(),
      status=case when p_finalize then 'closed' else 'draft' end,
      closed_at=case when p_finalize then coalesce(c.closed_at,now()) else null end,
      modified_at=case when c.status='closed' and p_edit_closed then now() else c.modified_at end,
      modified_by=case when c.status='closed' and p_edit_closed then u else c.modified_by end,
      modification_count=case when c.status='closed' and p_edit_closed then c.modification_count+1 else c.modification_count end
    where id=c.id returning * into c;
  else
    select coalesce(max(closing_number),0)+1 into v_number from public.jam_daily_closings where business_id=b;
    insert into public.jam_daily_closings(
      business_id,closing_date,closing_number,cashier_id,cashier_name,cash_currency,opening_fund,withdrawals,lines,
      total_mobile,total_pos,total_cash,total_usdt,total_zelle,total_binance,bcv_rate,notes,status,closed_at
    ) values (
      b,p_closing_date,v_number,u,trim(p_cashier_name),p_cash_currency,p_opening_fund,p_withdrawals,p_lines,
      v_mobile,v_pos,v_cash,v_usdt,v_zelle,v_binance,p_bcv_rate,nullif(trim(p_notes),''),case when p_finalize then 'closed' else 'draft' end,
      case when p_finalize then now() else null end
    ) returning * into c;
  end if;

  if p_finalize then
    -- La venta confirmada desde una cotización ya descontó su inventario.
    -- Caja diaria descuenta únicamente las unidades aún no descontadas para ese día.
    v_new_snapshot:='{}'::jsonb;
    for v_key in select jsonb_object_keys(v_raw_snapshot) loop
      select coalesce(sum(sl.quantity),0) into v_sales_qty
      from public.jam_sale_lines sl
      join public.jam_sales s on s.id=sl.sale_id and s.business_id=sl.business_id
      where s.business_id=b
        and sl.product_id=v_key::uuid
        and s.status not in ('cancelled','reversed')
        and (s.created_at at time zone 'America/Caracas')::date=p_closing_date;
      v_new_snapshot:=jsonb_set(
        v_new_snapshot,
        array[v_key],
        to_jsonb(greatest((v_raw_snapshot->>v_key)::numeric-v_sales_qty,0)),
        true
      );
    end loop;
    select id into v_warehouse from public.jam_warehouses
    where business_id=b and active order by created_at limit 1;
    if v_warehouse is null then raise exception 'No hay un depósito activo para descontar el inventario'; end if;
    v_revision:=coalesce(c.modification_count,0)+1;

    for v_key in
      select key from (
        select jsonb_object_keys(v_new_snapshot) as key
        union
        select jsonb_object_keys(v_old_snapshot) as key
      ) keys order by key
    loop
      v_product:=v_key::uuid;
      v_delta:=coalesce((v_new_snapshot->>v_key)::numeric,0)-coalesce((v_old_snapshot->>v_key)::numeric,0);
      if v_delta=0 then continue; end if;

      insert into public.jam_stock_balances(business_id,product_id,warehouse_id)
      values(b,v_product,v_warehouse) on conflict (business_id,product_id,warehouse_id) do nothing;
      select * into v_balance from public.jam_stock_balances
      where business_id=b and product_id=v_product and warehouse_id=v_warehouse for update;
      if v_delta>0 and v_balance.quantity<v_delta then
        raise exception 'Existencia insuficiente para modificar el cierre. Producto: %. Disponible: %, requerido adicional: %',
          (select name from public.jam_products where id=v_product),v_balance.quantity,v_delta;
      end if;
      update public.jam_stock_balances
      set quantity=quantity-v_delta,updated_at=now()
      where business_id=b and product_id=v_product and warehouse_id=v_warehouse
      returning * into v_balance;

      insert into public.jam_inventory_movements(
        business_id,product_id,warehouse_id,movement_type,quantity_delta,balance_after,reason,reference,idempotency_key,actor_id
      ) values (
        b,v_product,v_warehouse,
        case when v_delta>0 then 'exit' else 'entry' end,
        -v_delta,v_balance.quantity,
        case when v_delta>0 then 'Salida por cierre de caja' else 'Reintegro por modificación de cierre de caja' end,
        'Caja diaria #'||c.closing_number||' · '||c.closing_date,
        'cash-close:'||c.id::text||':revision:'||v_revision::text||':'||v_product::text,
        u
      );
    end loop;

    update public.jam_daily_closings set
      inventory_snapshot=v_new_snapshot,
      inventory_applied_at=coalesce(inventory_applied_at,now()),
      updated_at=now()
    where id=c.id returning * into c;
  end if;

  if p_edit_closed then
    v_after:=to_jsonb(c);
    insert into public.jam_system_audit(business_id,actor_id,entity_table,entity_id,action,reason,before_data,after_data)
    values(b,u,'jam_daily_closings',c.id::text,'daily_closing_modified',trim(p_edit_reason),v_before,v_after);
  end if;

  return to_jsonb(c);
end
$function$;

revoke all on function public.jam_daily_closing_save(date,text,text,numeric,numeric,jsonb,text,boolean,numeric,boolean,text) from public, anon;
grant execute on function public.jam_daily_closing_save(date,text,text,numeric,numeric,jsonb,text,boolean,numeric,boolean,text) to authenticated;

notify pgrst, 'reload schema';
