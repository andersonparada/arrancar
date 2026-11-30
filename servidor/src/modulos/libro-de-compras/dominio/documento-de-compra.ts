import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import type { DocumentoParaDestino } from '../../core/contratos/libro-de-compras.contratos.js';
import type { LineaCalculada } from './calculo-de-linea.js';
import type { RegimenDeIva } from './datos-fiscales-de-empresa.js';
import type { DestinoDeDocumento } from './destinos-de-documento.js';
import type { FacturaAnterior } from './factura-anterior.js';
import type { MotivoFueraDelLibro } from './fuera-del-libro.js';
import type { ClaseDeCargo } from './reglas-de-notas-de-debito.js';
import type { ImpuestoRetenido, ReglaDeRetencion } from './retencion-propuesta.js';
import type { MotivoSinCredito, TipoDeDocumento, TipoDte } from './tipos-de-documento.js';
import type { TotalesDelDocumento } from './totales-del-documento.js';

/** La tasa de IDP de un combustible tal como la guarda la línea (textos de `numeric`). */
export interface CombustibleDeLineaGuardada {
  vigenciaDeCombustibleId: string;
  galones: string;
  idpPorGalon: string;
  porcentajeDeEtanol: string;
}

/** Una línea ya resuelta y calculada, lista para guardar. */
export interface LineaDeDocumento extends LineaCalculada {
  numero: number;
  conceptoId: string;
  descripcion: string | null;
  tipo: 'bien' | 'servicio';
  esActivoFijo: boolean;
  esInventario: boolean;
  combustible: CombustibleDeLineaGuardada | null;
  /** El total de la línea en la moneda de la factura (en quetzales, igual a `total`). */
  totalEnMoneda: number;
}

/** Una retención fijada al registrar. Centavos enteros; el porcentaje, en centésimas. */
export interface RetencionDeDocumento {
  impuesto: ImpuestoRetenido;
  regla: ReglaDeRetencion;
  base: number;
  porcentaje: number | null;
  montoPropuesto: number;
  /** Lo que queda: 0 si el usuario la quitó. */
  monto: number;
  /** Obligatorio si `monto` difiere de `montoPropuesto`. */
  motivoDelAjuste: string | null;
  fecha: string;
}

/** El documento de compra completo que se registra: encabezado con totales, líneas y retenciones. */
export interface DocumentoDeCompra {
  id: string;
  empresaId: string;
  tipo: TipoDeDocumento;
  /** El código de la SAT; `null` en un documento sin FEL. */
  tipoDte: TipoDte | null;
  proveedorId: string;
  nitEmisor: string | null;
  nombreEmisor: string;
  nitReceptor: string | null;
  serie: string | null;
  numero: string;
  autorizacionFel: string | null;
  fechaEmision: string;
  fechaRecepcion: string;
  periodo: string;
  muestraEnReportesSat: boolean;
  motivoFueraDelLibro: MotivoFueraDelLibro | null;
  motivoSinCredito: MotivoSinCredito | null;
  /** Régimen de IVA de la empresa en el período del documento: la foto que se copia al registrar. */
  regimenIvaDeLaEmpresa: RegimenDeIva;
  documentoAfectadoId: string | null;
  /** La factura del sistema anterior que corrige una nota (en lugar de `documentoAfectadoId`). */
  facturaAnterior: FacturaAnterior | null;
  /** Solo en la nota de débito: qué cobra. Los intereses no cuentan como compra en los análisis. */
  claseDeCargo: ClaseDeCargo | null;
  destino: DestinoDeDocumento;
  /** Moneda de la factura; los montos fiscales de `totales` y las retenciones siguen en quetzales al tipo de la emisión. */
  moneda: string;
  /** Quetzales por una unidad de `moneda` (texto decimal); `"1"` en quetzales. */
  tipoDeCambio: string;
  /** El día del tipo usado; `null` en quetzales. */
  fechaDelTipoDeCambio: string | null;
  /** El total de la factura en su moneda, en centavos (en quetzales, igual a `totales.total`). */
  totalEnMoneda: number;
  totales: TotalesDelDocumento;
  observaciones: string | null;
  lineas: LineaDeDocumento[];
  retenciones: RetencionDeDocumento[];
}

/** Lo que el documento debe pagarse al proveedor: el total menos lo retenido (derivado, no se guarda). */
export function netoAPagar(documento: Pick<DocumentoDeCompra, 'totales' | 'retenciones'>): number {
  const retenido = documento.retenciones.reduce((suma, retencion) => suma + retencion.monto, 0);
  return documento.totales.total - retenido;
}

/** La serie y el número se guardan en mayúsculas y sin espacios (los mismos `check` de la tabla). */
export function normalizarSerieONumero(texto: string): string {
  return texto.replace(/\s+/g, '').toUpperCase();
}

/** Lo retenido en la moneda de la factura: el equivalente en quetzales al tipo del documento, sin pasar del total. */
function retencionesEnMoneda(documento: DocumentoDeCompra, retencionesEnQuetzales: number): number {
  if (documento.moneda === 'GTQ') return retencionesEnQuetzales;
  const convertido = TipoDeCambio.crear(documento.tipoDeCambio).aMoneda(retencionesEnQuetzales);
  return Math.min(convertido, documento.totalEnMoneda);
}

/** La moneda del documento tal como la ve el destino: moneda, tipo y totales en ella. */
function datosDeMoneda(documento: DocumentoDeCompra, retencionesEnQuetzales: number) {
  return {
    moneda: documento.moneda,
    tipoDeCambio: documento.tipoDeCambio,
    fechaDelTipoDeCambio: documento.fechaDelTipoDeCambio,
    totalEnMonedaCentavos: documento.totalEnMoneda,
    retencionesEnMonedaCentavos: retencionesEnMoneda(documento, retencionesEnQuetzales),
  };
}

/** Lo que recibe el destino en `<destino>.recibir_documento` y lo que lleva el evento de documento registrado. */
export function paraElDestino(documento: DocumentoDeCompra): DocumentoParaDestino {
  const retenciones = documento.retenciones.reduce((suma, retencion) => suma + retencion.monto, 0);
  return {
    ...datosDeMoneda(documento, retenciones),
    documentoId: documento.id,
    tipo: documento.tipo,
    proveedorId: documento.proveedorId,
    documentoAfectadoId: documento.documentoAfectadoId,
    facturaAnterior: documento.facturaAnterior
      ? {
          tipo: documento.facturaAnterior.tipo,
          serie: documento.facturaAnterior.serie,
          numero: documento.facturaAnterior.numero,
          fechaEmision: documento.facturaAnterior.fechaEmision,
        }
      : null,
    fechaEmision: documento.fechaEmision,
    totalCentavos: documento.totales.total,
    retencionesCentavos: retenciones,
    tieneActivoFijo: documento.lineas.some((linea) => linea.esActivoFijo),
  };
}
