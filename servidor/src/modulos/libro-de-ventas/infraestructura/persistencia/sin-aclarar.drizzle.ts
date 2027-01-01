import { and, eq, isNull, or, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { CLASES_DE_CARGO, esClaseDeContado } from '../../dominio/liquidacion/clases-de-liquidacion.js';
import type { DocumentoPorRevisar } from '../../dominio/liquidacion/sin-aclarar.js';
import { documentos } from './documentos.tablas.js';

/** La columna va calificada a mano: se usa dentro de subconsultas correlacionadas. */
const ID = sql.raw('libro_de_ventas.documentos.id');
const CONTADO = CLASES_DE_CARGO.filter(esClaseDeContado)
  .map((clase) => `'${clase}'`)
  .join(', ');

const liquidado = (filtro: string): SQL<string> =>
  sql<string>`coalesce((select sum(l.monto) from libro_de_ventas.liquidaciones_de_documento l
    where l.documento_id = ${ID} and ${sql.raw(filtro)}), 0)::text`;

const columnas = {
  tipo: documentos.tipo,
  estado: documentos.estado,
  clienteId: documentos.clienteId,
  destino: documentos.destino,
  total: documentos.total,
  liquidado: liquidado("l.momento = 'registro'"),
  contado: liquidado(`l.momento = 'registro' and l.clase in (${CONTADO})`),
  porCobrar: liquidado("l.momento = 'registro' and l.clase = 'por_cobrar_sin_cartera'"),
  alAnular: liquidado("l.momento = 'anulacion'"),
  retenciones: sql<string>`coalesce((select sum(r.monto) from libro_de_ventas.retenciones_recibidas r
    where r.documento_id = ${ID} and r.estado = 'vigente'), 0)::text`,
};

/** Los documentos sin destino y los cobrados de contado; RLS limita todo a la empresa de la transacción. */
export async function documentosPorRevisar(): Promise<DocumentoPorRevisar[]> {
  const cobradoDeContado = sql`exists (select 1 from libro_de_ventas.liquidaciones_de_documento l
    where l.documento_id = ${ID} and l.momento = 'registro' and l.clase in (${sql.raw(CONTADO)}))`;
  // La de una venta sin destino (consumidor final sin ficha) ya se cobró al vender: no falta aclarar nada.
  // La que cubre ventas ya anotadas tampoco: su dinero es el de la venta.
  const noSeCobroAlVender = and(isNull(documentos.moduloDeOrigen), eq(documentos.ligaVentas, false));
  const filas = await transaccionEnCurso()
    .select(columnas)
    .from(documentos)
    .where(
      or(and(isNull(documentos.destino), sql`${documentos.estado} = 'vigente'`, noSeCobroAlVender), cobradoDeContado),
    );
  return filas.map((fila) => ({
    tipo: fila.tipo,
    estado: fila.estado,
    conCliente: fila.clienteId !== null,
    conDestino: fila.destino !== null,
    totalCentavos: aCentavos(fila.total),
    liquidadoCentavos: aCentavos(fila.liquidado),
    contadoCentavos: aCentavos(fila.contado),
    porCobrarCentavos: aCentavos(fila.porCobrar),
    anotadoAlAnularCentavos: aCentavos(fila.alAnular),
    retencionesCentavos: aCentavos(fila.retenciones),
  }));
}
