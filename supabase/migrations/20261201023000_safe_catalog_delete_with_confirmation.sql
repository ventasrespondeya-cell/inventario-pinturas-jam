-- Safe permanent deletion for unused catalog records only.
-- Historical records are intentionally protected from deletion.
CREATE OR REPLACE FUNCTION public.jam_catalog_delete_product(
  p_product_id uuid,
  p_actor_id uuid DEFAULT auth.uid()
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public','auth'
AS $function$
DECLARE
  v_business uuid;
  v_product public.jam_products;
BEGIN
  v_business := public.jam_my_business(p_actor_id, true);
  SELECT * INTO v_product
  FROM public.jam_products
  WHERE id = p_product_id AND business_id = v_business
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Producto no encontrado';
  END IF;

  IF EXISTS (SELECT 1 FROM public.jam_stock_balances WHERE business_id=v_business AND product_id=p_product_id) THEN
    RAISE EXCEPTION 'No se puede eliminar: el producto tiene registros de inventario. Conserva el historial o ajusta el inventario primero.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.jam_inventory_movements WHERE business_id=v_business AND product_id=p_product_id) THEN
    RAISE EXCEPTION 'No se puede eliminar: el producto tiene movimientos de inventario asociados.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.jam_sale_lines WHERE business_id=v_business AND product_id=p_product_id) THEN
    RAISE EXCEPTION 'No se puede eliminar: el producto aparece en ventas. Se protege el historial comercial.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.jam_purchase_lines WHERE business_id=v_business AND product_id=p_product_id) THEN
    RAISE EXCEPTION 'No se puede eliminar: el producto aparece en compras. Se protege el historial comercial.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.jam_quote_lines WHERE business_id=v_business AND product_id=p_product_id) THEN
    RAISE EXCEPTION 'No se puede eliminar: el producto aparece en cotizaciones. Se protege el historial comercial.';
  END IF;

  DELETE FROM public.jam_products WHERE id=p_product_id AND business_id=v_business;
  RETURN jsonb_build_object('id',p_product_id,'deleted',true);
END
$function$;

CREATE OR REPLACE FUNCTION public.jam_catalog_delete_category(
  p_category_id uuid,
  p_actor_id uuid DEFAULT auth.uid()
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public','auth'
AS $function$
DECLARE
  v_business uuid;
BEGIN
  v_business := public.jam_my_business(p_actor_id, true);

  PERFORM 1 FROM public.jam_categories
  WHERE id=p_category_id AND business_id=v_business
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Categoría no encontrada';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.jam_products
    WHERE business_id=v_business AND category_id=p_category_id
  ) THEN
    RAISE EXCEPTION 'No se puede eliminar: esta categoría tiene productos asociados. Cambia primero la categoría de esos productos.';
  END IF;

  DELETE FROM public.jam_categories
  WHERE id=p_category_id AND business_id=v_business;

  RETURN jsonb_build_object('id',p_category_id,'deleted',true);
END
$function$;

REVOKE ALL ON FUNCTION public.jam_catalog_delete_product(uuid,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.jam_catalog_delete_category(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.jam_catalog_delete_product(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.jam_catalog_delete_category(uuid,uuid) TO authenticated;