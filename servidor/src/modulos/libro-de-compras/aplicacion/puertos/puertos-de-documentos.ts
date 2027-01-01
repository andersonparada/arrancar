import type { MarcaDeLineaDeFactura } from '../../dominio/marca-de-la-nota.js';
import type { LineasGuardadas } from '../../dominio/datos-del-evento-de-registro.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { TotalesEnMoneda } from '../../dominio/tope-de-notas.js';
import type { DocumentoParaDestino } from '../../../core/contratos/libro-de-compras.contratos.js';
import type { CausaDeAnulacion } from '../../dominio/baja-de-documento.js';
import type { RegimenDeIva } from '../../dominio/datos-fiscales-de-empresa.js';
import type { DestinoDeDocumento } from '../../dominio/destinos-de-documento.js';
import type { DocumentoDeCompra } from '../../dominio/documento-de-compra.js';
import type { DocumentoAnuladoConRetenciones } from '../../dominio/retencion-practicada.js';
import type { ConfiguracionDeRetenciones } from '../../dominio/retencion-propuesta.js';
import type { MotivoSinCredito, TipoDeDocumento } from '../../dominio/tipos-de-documento.js';

/** El proveedor de la cuenta con lo que el libro necesita de Terceros. */
export interface ProveedorParaDocumento {
  id: string;
  nombre: string;
  /** NIT normalizado; `null` si el tercero no tiene. */
  nit: string | null;
  /** DPI (CUI) normalizado; `null` si el tercero no tiene. */
  dpi: string | null;
  tipoDePersona: 'individual' | 'juridica';
  /** El papel de proveedor y el tercero siguen activos. */
  activo: boolean;
}

/** Lee proveedores de la cuenta de la transacción (RLS por cuenta). */
export interface ProveedoresParaDocumentos {
  buscar(proveedorId: string): Promise<ProveedorParaDocumento | null>;
  /** El proveedor de la cuenta cuyo tercero tiene ese NIT (normalizado); `null` si no hay. */
  buscarPorNit(nit: string): Promise<ProveedorParaDocumento | null>;
}

export interface ConceptoParaLinea {
  id: string;
  nombre: string;
  tipoPorOmision: 'bien' | 'servicio';
  esProductoAgropecuario: boolean;
  esActivoFijo: boolean;
  esInventario: boolean;
  activo: boolean;
}

/** Un combustible de la empresa con la tasa de IDP que rige en una fecha; `vigencia` es `null` si no hay tasa. */
export interface CombustibleConTasa {
  combustibleId: string;
  nombre: string;
  activo: boolean;
  vigencia: { id: string; idpPorGalon: string; porcentajeDeEtanol: string; ivaExento: boolean } | null;
}

/** Catálogos de la empresa que usan las líneas. */
export interface CatalogosParaDocumentos {
  conceptos(ids: readonly string[]): Promise<ConceptoParaLinea[]>;
  combustiblesConTasa(ids: readonly string[], fecha: string): Promise<CombustibleConTasa[]>;
}

/**
 * La factura que corrige una nota, con lo ya corregido por sus notas vigentes (de crédito y de débito). Montos en
 * centavos.
 */
export interface FacturaParaNota {
  /** La factura llegó después de un recibo: sus notas todavía no se anotan (FAC-LLEGA). */
  respaldaUnRecibo?: boolean;
  id: string;
  tipo: TipoDeDocumento;
  estado: 'vigente' | 'anulado';
  proveedorId: string;
  destino: DestinoDeDocumento;
  motivoSinCredito: MotivoSinCredito | null;
  /** Régimen de IVA con que se registró la factura (su foto). */
  regimenIvaDeLaEmpresa: RegimenDeIva;
  fechaEmision: string;
  muestraEnReportesSat: boolean;
  /** Moneda de la factura; ausente: quetzales (la factura del sistema anterior). */
  moneda?: string;
  total: number;
  iva: number;
  totalDeNotasDeCredito: number;
  ivaDeNotasDeCredito: number;
  totalDeNotasDeDebito: number;
  ivaDeNotasDeDebito: number;
  /** Los totales en la moneda de la factura (con los de sus notas vigentes); ausente: la del sistema anterior. */
  enMoneda?: TotalesEnMoneda;
}

/** La clave con que se busca un documento ya registrado en la empresa. */
export interface ClaveDeDocumento {
  tipo: TipoDeDocumento;
  proveedorId: string;
  muestraEnReportesSat: boolean;
  nitEmisor: string | null;
  serie: string | null;
  numero: string;
  autorizacionFel: string | null;
}

/** Guarda documentos nuevos y busca repetidos; RLS limita todo a la empresa de la transacción. */
export interface RepositorioDeDocumentos {
  /** Guarda el documento; `enPuente` son los números de las líneas cuyo costo va al puente de inventario. */
  agregar(documento: DocumentoDeCompra, enPuente: ReadonlySet<number>): Promise<LineasGuardadas>;
  /** Un documento vigente de la empresa activa que choca con la clave (SAT, FEL o del proveedor). */
  buscarRepetido(clave: ClaveDeDocumento): Promise<{ id: string } | null>;
}

/** Consultas de apoyo al registrar y al armar el formulario. */
export interface ConsultasDeDocumentos {
  /** La factura vigente o no; con `bloquear` la fila queda bloqueada hasta el fin de la transacción. */
  buscarFacturaParaNota(id: string, bloquear: boolean): Promise<FacturaParaNota | null>;
  /** El concepto y la marca de activo fijo de cada línea de una factura del libro. */
  marcasDeLaFactura(id: string): Promise<MarcaDeLineaDeFactura[]>;
  /** El destino del último documento que la empresa registró con ese proveedor. */
  ultimoDestinoDelProveedor(proveedorId: string): Promise<DestinoDeDocumento | null>;
  /**
   * El documento anulado más reciente de la empresa con la misma autorización FEL (o el mismo NIT del emisor, tipo,
   * serie y número) que retuvo algo; `null` si no hay. Solo trae las retenciones con monto mayor que cero.
   */
  buscarAnuladoConRetenciones(clave: ClaveDeDocumento): Promise<DocumentoAnuladoConRetenciones | null>;
}

/** Destinos de los documentos: Cuentas por pagar y los demás módulos que los reciben (por el mediador). */
export interface DestinosDeDocumentos {
  /**
   * Los destinos que se ofrecen a un documento **nuevo**: los módulos activos en la cuenta y, si la empresa anota aquí
   * sus compras ya pagadas, el propio libro en lugar de Cuentas por pagar.
   */
  activos(operador: Operador): Promise<DestinoDeDocumento[]>;
  /**
   * Si el destino puede seguir atendiendo lo que ya tiene (notas y bajas): su módulo está activo en la cuenta, aunque
   * la empresa ya no lo ofrezca. El propio libro atiende siempre.
   */
  atiende(operador: Operador, destino: DestinoDeDocumento): Promise<boolean>;
  /** Orden `<destino>.recibir_documento`, dentro de la transacción en curso; devuelve los avisos que el destino quiere dar. */
  recibir(operador: Operador, destino: DestinoDeDocumento, documento: DocumentoParaDestino): Promise<string[]>;
  /** Aviso `documento_por_anular`, antes de anular: el destino revierte lo suyo o lanza su error. */
  avisarPorAnular(operador: Operador, aviso: AvisoDeAnulacion): Promise<void>;
  /** Aviso `documento_por_eliminar`, antes de eliminar: el destino borra lo suyo o lanza su error. */
  avisarPorEliminar(operador: Operador, aviso: AvisoDeBaja): Promise<void>;
}

/** El aviso de anulación: además lleva el motivo y la causa (el destino no puede vetar una FEL anulada por su emisor). */
export type AvisoDeAnulacion = AvisoDeBaja & { motivo: string; causa: CausaDeAnulacion };

/** A qué destino y de qué documento se avisa una baja. */
export interface AvisoDeBaja {
  documentoId: string;
  destino: DestinoDeDocumento;
  /** El destino que pidió la baja, si fue él: ese no la atiende otra vez, pero los demás oyentes sí. */
  origen?: DestinoDeDocumento;
}

/** Datos de la empresa activa que guarda el módulo de Empresas. */
export interface DatosDeLaEmpresaParaDocumentos {
  /** El NIT de la empresa, tal como está escrito; `null` si no tiene. */
  nit(operador: Operador): Promise<string | null>;
  /** La fecha de inicio de la empresa (`aaaa-mm-dd`); `null` si aún no tiene. */
  fechaDeInicio(operador: Operador): Promise<string | null>;
}

/** Pone el NIT del emisor al proveedor que no tiene (orden `terceros.completar_nit`). */
export interface CompletadorDeNit {
  completar(operador: Operador, proveedorId: string, nit: string): Promise<void>;
}

/** Pone el CUI del vendedor al proveedor que no tiene (orden `terceros.completar_dpi`). */
export interface CompletadorDeDpi {
  completar(operador: Operador, proveedorId: string, dpi: string): Promise<void>;
}

/** Tasas, mínimos y plazos fiscales resueltos para la empresa (empresa, cuenta, instalación o por omisión). */
export interface ConfiguracionFiscal {
  /** Tasa del IVA en centésimas (12 % → 1200). */
  tasaDeIva: number;
  retenciones: ConfiguracionDeRetenciones;
  diasHabilesIva: number;
  diasHabilesIsr: number;
  /** Primer día en que ya no se aceptan los regímenes ni las familias derogadas (`aaaa-mm-dd`). */
  fechaDeDerogacion: string;
}

export interface LectorDeConfiguracionFiscal {
  paraEmpresa(contexto: ContextoEmpresa): Promise<ConfiguracionFiscal>;
}
