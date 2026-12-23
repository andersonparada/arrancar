import type {
  DatosDeDocumentoRegistrado,
  DocumentoAfectadoDeNota,
  LineaDeDocumentoRegistrado,
  RetencionDeDocumentoRegistrado,
} from '../../core/contratos/libro-de-compras.contratos.js';
import { paraElDestino, type DocumentoDeCompra } from './documento-de-compra.js';

/** Lo que el documento no sabe de sí mismo y el evento necesita. */
export interface ContextoDelEventoDeRegistro {
  /** La fecha de inicio de la empresa; `null` si aún no tiene. */
  fechaDeInicio: string | null;
  regimenIsr: string | null;
  /** La emisión de la factura que corrige la nota (la del libro o la del sistema anterior). */
  emisionDeLaFacturaAfectada: string | null;
}

/** Lo que solo se sabe al guardar cada línea (por su número). */
export interface LineaGuardada {
  lineaId: string;
  enPuenteDeInventario: boolean;
}

export type LineasGuardadas = ReadonlyMap<number, LineaGuardada>;

/** La emisión, o la fecha de inicio de la empresa si el documento se emitió antes (como R1 de Cuentas por pagar). */
export function fechaDeEfectoDe(fechaEmision: string, fechaDeInicio: string | null): string {
  return fechaDeInicio !== null && fechaEmision < fechaDeInicio ? fechaDeInicio : fechaEmision;
}

/** La emisión real de la factura afectada, sin subirla a la fecha de inicio: así se sabe que es de antes del inicio (E-2). */
function afectadoPor(
  documento: DocumentoDeCompra,
  { emisionDeLaFacturaAfectada }: ContextoDelEventoDeRegistro,
): DocumentoAfectadoDeNota | null {
  if (emisionDeLaFacturaAfectada === null) return null;
  return { documentoId: documento.documentoAfectadoId, fechaDeEfecto: emisionDeLaFacturaAfectada };
}

const lineasDelEvento = (documento: DocumentoDeCompra, guardadas: LineasGuardadas): LineaDeDocumentoRegistrado[] =>
  documento.lineas.map((linea) => ({
    ...guardadas.get(linea.numero),
    esInventario: linea.esInventario,
    numero: linea.numero,
    conceptoId: linea.conceptoId,
    tipo: linea.tipo,
    esActivoFijo: linea.esActivoFijo,
    esCombustible: linea.combustible !== null,
    baseCentavos: linea.base,
    ivaCentavos: linea.iva,
    ivaNoAcreditableCentavos: linea.ivaNoAcreditable,
    idpCentavos: linea.idp,
    exentoCentavos: linea.exento,
    otrosImpuestosCentavos: linea.otrosImpuestos,
    totalCentavos: linea.total,
  }));

/** Solo viajan las retenciones que quedaron con monto (la que el usuario quitó no cuenta). */
const retencionesDelEvento = (documento: DocumentoDeCompra): RetencionDeDocumentoRegistrado[] =>
  documento.retenciones
    .filter((retencion) => retencion.monto > 0)
    .map((retencion) => ({
      impuesto: retencion.impuesto,
      regla: retencion.regla,
      montoCentavos: retencion.monto,
      fecha: retencion.fecha,
    }));

/** Los datos de `libro-de-compras.documento_registrado` versión 3 (diseño de Contabilidad §4.2). Todo en centavos. */
export function datosDelEventoDeRegistro(
  documento: DocumentoDeCompra,
  contexto: ContextoDelEventoDeRegistro,
  guardadas: LineasGuardadas = new Map(),
): DatosDeDocumentoRegistrado {
  return {
    ...paraElDestino(documento),
    empresaId: documento.empresaId,
    destino: documento.destino,
    fechaDeEfecto: fechaDeEfectoDe(documento.fechaEmision, contexto.fechaDeInicio),
    periodoDelLibro: documento.periodo,
    regimenIva: documento.regimenIvaDeLaEmpresa,
    regimenIsr: contexto.regimenIsr,
    serie: documento.serie,
    numero: documento.numero,
    nitEmisor: documento.nitEmisor,
    lineas: lineasDelEvento(documento, guardadas),
    retenciones: retencionesDelEvento(documento),
    documentoAfectado: afectadoPor(documento, contexto),
  };
}
