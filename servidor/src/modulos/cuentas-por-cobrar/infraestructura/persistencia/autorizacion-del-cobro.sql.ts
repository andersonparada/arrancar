import { sql, type SQL } from 'drizzle-orm';

/**
 * Quién autorizó sobre el tope el dinero recibido sin caja, como `{autorizadaPor, autoaprobada}`; nulo si no hizo falta.
 * Sale de la auditoría (recursos sin datos sensibles): la del cobro, o la de la venta que lo recibió, que se anotó en la
 * misma transacción (mismo `creado_en`). Los argumentos son SQL con el nombre completo de la columna.
 */
export const autorizacionDeLaVenta = (ventaId: SQL, creadoEn: SQL) => sql`(
  select case when a.anterior->'cobroDirecto'->>'autorizadoPor' is not null then jsonb_build_object(
      'autorizadaPor', a.anterior->'cobroDirecto'->'autorizadoPor',
      'autoaprobada', a.anterior->'cobroDirecto'->'autoaprobado') end
    from core.auditoria a
   where a.recurso = 'cuentas-por-cobrar.ventas' and a.registro_id = ${ventaId}::text
     and a.anterior ? 'cobroDirecto' and a.creado_en = ${creadoEn}
   limit 1)`;

export const autorizacionDelCobro = (cobro: { id: SQL; ventaId: SQL; creadoEn: SQL }) => sql`coalesce(
  (select nullif(a.anterior->'autorizacion', 'null'::jsonb)
     from core.auditoria a
    where a.recurso = 'cuentas-por-cobrar.cobros' and a.registro_id = ${cobro.id}::text and a.accion = 'crear'
    limit 1),
  ${autorizacionDeLaVenta(cobro.ventaId, cobro.creadoEn)})`;
