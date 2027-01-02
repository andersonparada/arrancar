import type { RegimenDeIva } from '../../dominio/datos-fiscales-de-empresa.js';
import type { DestinoDeDocumento } from '../../dominio/destinos-de-documento.js';
import type { MotivoFueraDelLibro } from '../../dominio/fuera-del-libro.js';
import type { ImpuestoRetenido, ReglaDeRetencion } from '../../dominio/retencion-propuesta.js';
import type { FacturaAnteriorDto } from './factura-anterior.dto.js';
import type { ClaseDeCargo } from '../../dominio/reglas-de-notas-de-debito.js';
import type { MotivoSinCredito, TipoDeDocumento, TipoDte } from '../../dominio/tipos-de-documento.js';

/** Todo el dinero viaja como texto con dos decimales (`"1250.50"`). */
export interface LineaDeDocumentoDto {
  numero: number;
  conceptoId: string;
  descripcion: string | null;
  tipo: 'bien' | 'servicio';
  esActivoFijo: boolean;
  esInventario: boolean;
  combustible: {
    vigenciaDeCombustibleId: string;
    galones: string;
    idpPorGalon: string;
    porcentajeDeEtanol: string;
  } | null;
  /** El total de la línea en la moneda de la factura (en quetzales, igual a `total`). */
  totalEnMoneda: string;
  total: string;
  exento: string;
  otrosImpuestos: string;
  idp: string;
  /** `true`: el IDP es el que dice la factura; `false`: salió de los galones. */
  idpEscrito: boolean;
  base: string;
  iva: string;
  ivaNoAcreditable: string;
  /** Derivado: `total − iva + iva_no_acreditable`; lo que Contabilidad llevará al gasto, activo o inventario. */
  costo: string;
}

export interface RetencionDto {
  impuesto: ImpuestoRetenido;
  regla: ReglaDeRetencion;
  base: string;
  /** Porcentaje con dos decimales (`"15.00"`); `null` en el ISR por escalones. */
  porcentaje: string | null;
  montoPropuesto: string;
  /** Lo que queda: `"0.00"` si el usuario la quitó. */
  monto: string;
  motivoDelAjuste: string | null;
  fecha: string;
}

export interface TotalesDeDocumentoDto {
  total: string;
  base: string;
  iva: string;
  ivaNoAcreditable: string;
  idp: string;
  exento: string;
  otrosImpuestos: string;
}

/** El documento; en la vista previa (`/calcular`) todavía no tiene `id`. */
export interface DocumentoDto {
  id: string | null;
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
  /** Régimen de IVA de la empresa en el período del documento (con el que se registró). */
  regimenIvaDeLaEmpresa: RegimenDeIva;
  documentoAfectadoId: string | null;
  /** La factura del sistema anterior que corrige la nota, en lugar de `documentoAfectadoId`. */
  facturaAnterior: FacturaAnteriorDto | null;
  /** Solo en la nota de débito: qué cobra (precio, intereses u otros). */
  claseDeCargo: ClaseDeCargo | null;
  destino: DestinoDeDocumento;
  observaciones: string | null;
  /** Moneda de la factura; `totales` y las retenciones están siempre en quetzales (al tipo de la emisión). */
  moneda: string;
  /** Quetzales por una unidad de la moneda (`"1"` en quetzales). */
  tipoDeCambio: string;
  /** El día del tipo usado; `null` en quetzales. */
  fechaDelTipoDeCambio: string | null;
  /** El total de la factura en su moneda. */
  totalEnMoneda: string;
  totales: TotalesDeDocumentoDto;
  /** Derivado: el total menos lo retenido. */
  netoAPagar: string;
  lineas: LineaDeDocumentoDto[];
  retenciones: RetencionDto[];
}

/** La respuesta de calcular y de registrar: el documento y los avisos que no bloquean. */
export interface DocumentoConAvisosDto {
  documento: DocumentoDto;
  avisos: string[];
}

/** Lo que responde registrar. */
export interface DocumentoRegistradoDto extends DocumentoConAvisosDto {
  /** Los mismos avisos sin el del conteo: quien muestra el pago del documento ya lo dice junto a él. */
  avisosSinElDelConteo: string[];
}

/** Un destino al que se puede mandar un documento, con su módulo activo en la cuenta. */
export interface DestinoDto {
  clave: DestinoDeDocumento;
}

/** El destino del último documento que la empresa registró con ese proveedor; `null` si es el primero. */
export interface DestinoSugeridoDto {
  destino: DestinoDeDocumento | null;
}
