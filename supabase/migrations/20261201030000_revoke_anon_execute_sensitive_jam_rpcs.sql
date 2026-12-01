-- Endurece los RPC sensibles: no deben ser invocables sin iniciar sesión.
-- Los usuarios autenticados conservan acceso; las funciones validan su rol internamente.
REVOKE ALL ON FUNCTION public.jam_catalog_delete_category(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.jam_catalog_delete_category(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.jam_catalog_delete_product(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.jam_catalog_delete_product(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.jam_daily_closing_save(date, text, text, numeric, numeric, jsonb, text, boolean, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.jam_daily_closing_save(date, text, text, numeric, numeric, jsonb, text, boolean, numeric) TO authenticated;
