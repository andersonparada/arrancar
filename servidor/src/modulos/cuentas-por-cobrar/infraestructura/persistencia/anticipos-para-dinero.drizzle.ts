import { and, eq, inArray, isNull, notExists, or, sql } from 'drizzle-orm';
import { momentoDeRegistro } from '../../../core/base-datos/momento-de-registro.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DineroDirecto } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import { documentos as documentosDeVenta } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import type { ReciboAlCorte } from '../../dominio/reportes-de-cartera/cartera-al-corte.js';
import { cobros } from './cobros.tablas.js';

/** El anticipo facturado ya lo cuenta el libro de ventas como venta: no se cuenta otra vez. */
const sinFacturaEnElLibro = (conLibroDeVentas: boolean) => {
  if (!conLibroDeVentas) return undefined;
  const suFactura = transaccionEnCurso()
    .select({ uno: sql`1` })
    .from(documentosDeVenta)
    .where(
      and(
        eq(documentosDeVenta.autorizacionFel, cobros.autorizacionFelDeAnticipo),
        eq(documentosDeVenta.estado, 'vigente'),
      ),
    );
  return or(isNull(cobros.autorizacionFelDeAnticipo), notExists(suFactura));
};

/** Lo adelantado que aún no se aplica a una venta, en el mes en que se pactó entregar o, sin él, en el que se recibió. */
export async function anticiposSinAplicar(
  recibos: readonly ReciboAlCorte[],
  conLibroDeVentas: boolean,
): Promise<DineroDirecto[]> {
  const saldos = new Map(recibos.filter((r) => r.esAnticipo && r.saldoCentavos > 0).map((r) => [r.id, r]));
  if (saldos.size === 0) return [];
  const filas = await transaccionEnCurso()
    .select({
      id: cobros.id,
      registradoEn: momentoDeRegistro(cobros.creadoEn),
      mes: sql<string>`to_char(coalesce(${cobros.fechaPactadaDePrestacion}, ${cobros.fecha}), 'YYYY-MM-01')`,
    })
    .from(cobros)
    .where(and(inArray(cobros.id, [...saldos.keys()]), sinFacturaEnElLibro(conLibroDeVentas)));
  return filas.map((fila) => ({ ...fila, clase: 'anticipo', centavos: saldos.get(fila.id)!.saldoCentavos }));
}
