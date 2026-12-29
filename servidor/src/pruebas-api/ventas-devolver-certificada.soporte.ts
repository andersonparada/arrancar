/** Lo que las pruebas de devolver de una venta certificada leen y fuerzan en la base (FEL-C11). */
import { comoPropietario } from './soporte/consultas-de-propietario.js';

export const tramiteDe = async (ventaId: string) => {
  const [fila] = await comoPropietario<{ estado: string; clase: string; por_que_falta: string | null }>(
    `select estado, clase, por_que_falta from cuentas_por_cobrar.tramites_fel
      where venta_id = $1 order by creado_en desc limit 1`,
    [ventaId],
  );
  return fila ?? null;
};

export const notasDelLibro = (ventaId: string) =>
  comoPropietario<Record<string, string>>(
    `select c.origen, c.medio, c.tipo_dte, n.total::text as total, n.iva::text as iva
       from cuentas_por_cobrar.tramites_fel t
       join cuentas_por_cobrar.certificaciones_fel c on c.id = t.certificacion_id
       join libro_de_ventas.documentos n on n.id = c.documento_de_libro_id
      where t.venta_id = $1`,
    [ventaId],
  );

export const devolucionesDeLaBase = (ventaId: string) =>
  comoPropietario<Record<string, unknown>>(
    `select total::text as total, entregado::text as entregado, por_regularizar, certificacion_id
       from cuentas_por_cobrar.devoluciones_de_venta where venta_id = $1`,
    [ventaId],
  );

/** La factura, como si se hubiera emitido hace cinco días: ya no se anula en línea. */
export async function vencer(ventaId: string) {
  const tabla = 'cuentas_por_cobrar.certificaciones_fel';
  await comoPropietario(`alter table ${tabla} disable trigger user`, []);
  await comoPropietario(
    `update ${tabla} set fecha_de_emision = fecha_de_emision - 5, emitido_en = emitido_en - interval '5 days'
      where id = (select certificacion_id from cuentas_por_cobrar.ventas where id = $1)`,
    [ventaId],
  );
  await comoPropietario(`alter table ${tabla} enable trigger user`, []);
}
