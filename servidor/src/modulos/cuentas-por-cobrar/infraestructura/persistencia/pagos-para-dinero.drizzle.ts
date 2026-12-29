import { and, eq, gte, inArray } from 'drizzle-orm';
import { momentoDeRegistro } from '../../../core/base-datos/momento-de-registro.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { HechoDeDinero, PagoPendiente } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import type { DocumentoAlCorte } from '../../dominio/reportes-de-cartera/cartera-al-corte.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { ventas } from './ventas.tablas.js';

/** De cada documento de cartera que nació del libro de ventas, el id del documento de venta. */
async function documentosDeVenta(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const filas = await transaccionEnCurso()
    .select({ id: documentosDeCartera.id, documentoId: documentosDeCartera.documentoId })
    .from(documentosDeCartera)
    .where(inArray(documentosDeCartera.id, ids));
  return new Map(filas.flatMap(({ id, documentoId }) => (documentoId ? [[id, documentoId] as const] : [])));
}

/**
 * Lo que los clientes deben, en la fecha en que se espera: la que prometieron, el vencimiento o, sin ellos, la emisión.
 * Los abonos (notas de crédito) restan en la suya.
 */
export async function cobrosPendientes(documentos: readonly DocumentoAlCorte[]): Promise<PagoPendiente[]> {
  const conSaldo = documentos.filter(({ saldoCentavos }) => saldoCentavos !== 0);
  const deVenta = await documentosDeVenta(conSaldo.map(({ id }) => id));
  return conSaldo.map((documento) => {
    const documentoDeVentaId = deVenta.get(documento.id);
    return {
      sentido: 'entra',
      concepto: documento.clienteNombre,
      fecha: documento.fechaProbableDePago ?? documento.vencimiento ?? documento.fechaEmision,
      centavos: documento.lado === 'abono' ? -documento.saldoCentavos : documento.saldoCentavos,
      ...(documentoDeVentaId && documento.lado === 'cargo' ? { documentoDeVentaId } : {}),
    };
  });
}

type VentaDeControl = { id: string; registradoEn: string; fecha: string; total: string; tipoDeCambio: string };

function aHecho({ id, registradoEn, fecha, total, tipoDeCambio }: VentaDeControl): HechoDeDinero {
  const centavos = Math.round(aCentavos(total) * Number(tipoDeCambio));
  return {
    id,
    registradoEn,
    clase: 'venta',
    mes: `${fecha.slice(0, 7)}-01`,
    baseCentavos: centavos,
    ivaCentavos: 0,
    totalCentavos: centavos,
    consumeCentavos: centavos,
    exportacionCentavos: 0,
  };
}

/** Las ventas de control (sin factura electrónica): las formales las cuenta el libro de ventas. */
export async function ventasDeControl(desde: string): Promise<HechoDeDinero[]> {
  const filas = await transaccionEnCurso()
    .select({
      id: ventas.id,
      registradoEn: momentoDeRegistro(ventas.creadoEn),
      fecha: ventas.fecha,
      total: ventas.total,
      tipoDeCambio: ventas.tipoDeCambio,
    })
    .from(ventas)
    .where(and(eq(ventas.clase, 'control'), eq(ventas.estado, 'vigente'), gte(ventas.fecha, desde)));
  return filas.map(aHecho);
}
