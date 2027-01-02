import { and, asc, count, desc, eq, inArray, sql, sum, type SQL } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DocumentoListadoDto,
  FiltroDeDocumentos,
  PaginaDeDocumentosDto,
  PaginacionDeDocumentos,
} from '../../aplicacion/dto/documento-listado.dto.js';
import type { ConsultasDeListaDeDocumentos } from '../../aplicacion/puertos/puertos-de-baja-de-documentos.js';
import { accionesDeDocumento } from '../../dominio/baja-de-documento.js';
import { documentosConPagos } from './documentos-con-pagos.consulta.js';
import { documentos } from './documentos.tablas.js';
import { documentosEnSituacion } from './lista-de-compras-pagadas.drizzle.js';
import { recibosDeFactura } from './recibos-de-factura.tablas.js';
import { retenciones } from './retenciones.tablas.js';
import { recibosSinFacturaSql } from './sql-de-recibos-sin-factura.js';

type FilaDeDocumento = typeof documentos.$inferSelect;

interface NotasDeUnaFactura {
  vigentes: number;
  enTotal: number;
}

/** El mes del libro de cualquier fecha: su primer día. */
const primerDiaDelMes = (fecha: string): string => `${fecha.slice(0, 7)}-01`;

function condiciones(filtro: FiltroDeDocumentos): SQL | undefined {
  return and(
    filtro.periodo ? eq(documentos.periodo, primerDiaDelMes(filtro.periodo)) : undefined,
    filtro.proveedorId ? eq(documentos.proveedorId, filtro.proveedorId) : undefined,
    filtro.estado && filtro.estado !== 'todos' ? eq(documentos.estado, filtro.estado) : undefined,
    filtro.destino ? eq(documentos.destino, filtro.destino) : undefined,
    filtro.tipo ? eq(documentos.tipo, filtro.tipo) : undefined,
    porLoQueFalta(filtro),
  );
}

/** «Recibos sin factura» y la situación del pago, que se miran fuera de la tabla del documento. */
function porLoQueFalta({ sinFactura, situacionDePago }: FiltroDeDocumentos): SQL | undefined {
  return and(
    sinFactura ? recibosSinFacturaSql : undefined,
    situacionDePago ? documentosEnSituacion(situacionDePago) : undefined,
  );
}

/** Los recibos sin factura se piden por proveedor, del más antiguo al más nuevo; lo demás, lo más reciente primero. */
const ordenDe = ({ sinFactura }: FiltroDeDocumentos): SQL[] =>
  sinFactura
    ? [asc(documentos.nombreEmisor), asc(documentos.fechaEmision), asc(documentos.creadoEn)]
    : [desc(documentos.periodo), desc(documentos.fechaEmision), desc(documentos.creadoEn)];

const accionesDeLaFila = (fila: FilaDeDocumento, notas: NotasDeUnaFactura) =>
  accionesDeDocumento({
    anulado: fila.estado === 'anulado',
    procesadoEnElDestino: fila.procesadoEnDestinoEn !== null,
    notasVigentes: notas.vigentes,
    notasEnTotal: notas.enTotal,
  });

/** Con factura de por medio no se elimina ninguno de los dos, y el recibo no se anula; con pagos, tampoco se elimina. */
function respaldoDeLaFila(
  fila: FilaDeDocumento,
  { factura, esDeRecibos, tuvoPagos }: Pick<DatosDeLaFila, 'factura' | 'esDeRecibos' | 'tuvoPagos'>,
) {
  const respaldaUnRecibo = esDeRecibos && fila.estado === 'vigente';
  const bloqueos = {
    ...(factura ? { puedeAnular: false, puedeEliminar: false } : {}),
    ...(esDeRecibos || tuvoPagos ? { puedeEliminar: false } : {}),
  };
  return { factura, respaldaUnRecibo, ...bloqueos };
}

/** Las fechas del documento y su moneda (el `total` de la lista está siempre en quetzales). */
const fechasYMonedaDeLaFila = (fila: FilaDeDocumento) => ({
  fechaEmision: fila.fechaEmision,
  fechaRecepcion: fila.fechaRecepcion,
  periodo: fila.periodo,
  moneda: fila.moneda,
  totalEnMoneda: fila.totalEnMoneda,
});

interface DatosDeLaFila {
  notas: NotasDeUnaFactura;
  retenido: number;
  factura: string | null;
  /** Es la factura de uno o varios recibos, vigente o anulada. */
  esDeRecibos: boolean;
  tuvoPagos: boolean;
}

function filaDeLista(fila: FilaDeDocumento, { notas, retenido, ...respaldo }: DatosDeLaFila): DocumentoListadoDto {
  const total = aCentavos(fila.total);
  return {
    id: fila.id,
    tipo: fila.tipo,
    tipoDte: fila.tipoDte,
    proveedorId: fila.proveedorId,
    nombreEmisor: fila.nombreEmisor,
    serie: fila.serie,
    numero: fila.numero,
    ...fechasYMonedaDeLaFila(fila),
    destino: fila.destino,
    estado: fila.estado,
    muestraEnReportesSat: fila.muestraEnReportesSat,
    regimenIvaDeLaEmpresa: fila.regimenIvaDeLaEmpresa,
    documentoAfectadoId: fila.documentoAfectadoId,
    total: deCentavos(total),
    retenido: deCentavos(retenido),
    netoAPagar: deCentavos(total - retenido),
    procesado: fila.procesadoEnDestinoEn !== null,
    ...accionesDeLaFila(fila, notas),
    ...respaldoDeLaFila(fila, respaldo),
  };
}

/** La factura vigente de cada recibo de la página (`A-123`). */
async function facturasDe(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const filas = await transaccionEnCurso()
    .select({ reciboId: recibosDeFactura.reciboId, serie: documentos.serie, numero: documentos.numero })
    .from(recibosDeFactura)
    .innerJoin(documentos, eq(documentos.id, recibosDeFactura.facturaId))
    .where(and(inArray(recibosDeFactura.reciboId, ids), sql`${recibosDeFactura.vigente}`));
  return new Map(filas.map(({ reciboId, serie, numero }) => [reciboId, serie ? `${serie}-${numero}` : numero]));
}

/** Cuáles de la página son la factura de algún recibo. */
async function facturasDeRecibos(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .selectDistinct({ facturaId: recibosDeFactura.facturaId })
    .from(recibosDeFactura)
    .where(inArray(recibosDeFactura.facturaId, ids));
  return new Set(filas.map(({ facturaId }) => facturaId));
}

/** Lo que impide anular o eliminar los de la página: su factura, sus recibos y sus pagos. */
async function loQueAtaA(ids: string[]) {
  const facturas = await facturasDe(ids);
  const deRecibos = await facturasDeRecibos(ids);
  return { facturas, deRecibos, conPagos: await documentosConPagos(ids) };
}

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class ConsultasDeListaDeDocumentosDrizzle implements ConsultasDeListaDeDocumentos {
  async listar(filtro: FiltroDeDocumentos, { pagina, limite }: PaginacionDeDocumentos): Promise<PaginaDeDocumentosDto> {
    const donde = condiciones(filtro);
    const [cuenta] = await transaccionEnCurso().select({ total: count() }).from(documentos).where(donde);
    const filas = await transaccionEnCurso()
      .select()
      .from(documentos)
      .where(donde)
      .orderBy(...ordenDe(filtro))
      .limit(limite)
      .offset((pagina - 1) * limite);
    const ids = filas.map((fila) => fila.id);
    const notas = await this.notasDeLasFacturas(ids);
    const retenidos = await this.retenidoPorDocumento(ids);
    const { facturas, deRecibos, conPagos } = await loQueAtaA(ids);
    const elementos = filas.map((fila) =>
      filaDeLista(fila, {
        notas: notas.get(fila.id) ?? { vigentes: 0, enTotal: 0 },
        retenido: retenidos.get(fila.id) ?? 0,
        factura: facturas.get(fila.id) ?? null,
        esDeRecibos: deRecibos.has(fila.id),
        tuvoPagos: conPagos.has(fila.id),
      }),
    );
    return { elementos, total: cuenta?.total ?? 0, pagina, limite };
  }

  /** Cuántas notas de crédito, vigentes y en total, rebajan a cada documento de la página. */
  private async notasDeLasFacturas(ids: string[]): Promise<Map<string, NotasDeUnaFactura>> {
    const resultado = new Map<string, NotasDeUnaFactura>();
    if (ids.length === 0) return resultado;
    const filas = await transaccionEnCurso()
      .select({
        facturaId: documentos.documentoAfectadoId,
        enTotal: count(),
        vigentes: sql<number>`count(*) filter (where ${documentos.estado} = 'vigente')`.mapWith(Number),
      })
      .from(documentos)
      .where(inArray(documentos.documentoAfectadoId, ids))
      .groupBy(documentos.documentoAfectadoId);
    for (const fila of filas) {
      if (fila.facturaId) resultado.set(fila.facturaId, { vigentes: fila.vigentes, enTotal: fila.enTotal });
    }
    return resultado;
  }

  /** Lo retenido a cada documento de la página, en centavos. */
  private async retenidoPorDocumento(ids: string[]): Promise<Map<string, number>> {
    const resultado = new Map<string, number>();
    if (ids.length === 0) return resultado;
    const filas = await transaccionEnCurso()
      .select({ documentoId: retenciones.documentoId, retenido: sum(retenciones.monto) })
      .from(retenciones)
      .where(inArray(retenciones.documentoId, ids))
      .groupBy(retenciones.documentoId);
    for (const fila of filas) resultado.set(fila.documentoId, aCentavos(fila.retenido ?? '0'));
    return resultado;
  }
}
