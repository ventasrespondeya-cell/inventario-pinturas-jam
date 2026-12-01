-- Fix ambiguous PL/pgSQL variable/column references in purchase receipt and sale confirmation.
DO $migration$
DECLARE v_definition text;
BEGIN
  SELECT pg_get_functiondef('public.jam_purchase_receive_and_post(jsonb,uuid)'::regprocedure)
    INTO v_definition;
  v_definition := replace(
    v_definition,
    'select id,rate into rateid,rate from public.jam_exchange_rates where business_id=b and effective_at=p.document_date and base_currency=''USD'' and quote_currency=''VES'' and upper(source) like ''%BCV%'';',
    'select er.id,er.rate into rateid,rate from public.jam_exchange_rates er where er.business_id=b and er.effective_at=p.document_date and er.base_currency=''USD'' and er.quote_currency=''VES'' and upper(er.source) like ''%BCV%'';'
  );
  IF position('select er.id,er.rate into rateid,rate' in v_definition) = 0 THEN
    RAISE EXCEPTION 'No se pudo validar jam_purchase_receive_and_post';
  END IF;
  EXECUTE v_definition;
END
$migration$;

DO $migration$
DECLARE v_definition text;
BEGIN
  SELECT pg_get_functiondef('public.jam_sale_confirm(jsonb,uuid)'::regprocedure)
    INTO v_definition;
  v_definition := regexp_replace(
    v_definition,
    '(^|[^.[:alnum:]_])rate([^[:alnum:]_]|$)',
    '\1v_exchange_rate\2',
    'g'
  );
  v_definition := replace(
    v_definition,
    'update public.jam_sales set paid_total=least(paid,total),change_total=greatest(paid-total,0),status=case when paid>=total then ''paid'' when paid>0 then ''partially_paid'' else ''credit'' end where id=sid returning * into r;',
    'update public.jam_sales as sale_row set paid_total=least(paid,sale_row.total),change_total=greatest(paid-sale_row.total,0),status=case when paid>=sale_row.total then ''paid'' when paid>0 then ''partially_paid'' else ''credit'' end where sale_row.id=sid returning sale_row.* into r;'
  );
  IF position('v_exchange_rate' in v_definition) = 0
     OR position('sale_row.total' in v_definition) = 0 THEN
    RAISE EXCEPTION 'No se pudo validar jam_sale_confirm';
  END IF;
  EXECUTE v_definition;
END
$migration$;