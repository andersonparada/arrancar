import '../../core/contratos/libro-de-ventas-notas-rechazadas.contratos.js';
import type { CobradoEnLaVenta } from '../../core/contratos/cuentas-por-cobrar-certificacion.contratos.js';
import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type {
  ClaseSinCartera,
  DestinoDeDocumentoDeVenta,
  LineaDeVentaRegistrada,
  LiquidacionEnEvento,
  RegularizacionEnEvento,
  TipoDeDocumentoDeVenta,
} from '../../core/contratos/libro-de-ventas.contratos.js';

export interface DatosDelDocumentoRegistrado {
  documentoId: string;
  empresaId: string;
  tipo: TipoDeDocumentoDeVenta;
  clienteId: string | null;
  periodo: string;
  fechaEmision: string;
  totalCentavos: number;
  moneda: string;
  destino: DestinoDeDocumentoDeVenta | null;
  lineas: LineaDeVentaRegistrada[];
  tieneVentaDeActivo?: boolean;
  /** Cómo se liquidó un documento sin destino; vacío si va a la cartera. */
  liquidacion: LiquidacionEnEvento[];
  /** Lo que suman las retenciones que nacieron con el documento. */
  retencionesCentavos: number;
  /** El dinero de la venta certificada a consumidor final sin ficha, que no deja recibo. */
  cobradoEnLaVenta?: CobradoEnLaVenta[];
  /** La nota que reemplaza a una rechazada por la SAT. */
  contraPorRegularizar?: boolean;
  /** La factura cubre ventas ya anotadas sin factura. */
  regulariza?: RegularizacionEnEvento;
}

/** Un documento quedó registrado en el libro de ventas (lo escucha Contabilidad, cuando exista). Se publica tras confirmar. */
export class DocumentoDeVentaRegistrado extends EventoDominio<DatosDelDocumentoRegistrado> {
  readonly nombre = 'libro-de-ventas.documento_registrado';

  constructor(datos: DatosDelDocumentoRegistrado) {
    super(datos);
  }
}

export interface DatosDeNotaSinEfecto {
  documentoId: string;
  empresaId: string;
  clienteId: string | null;
  fechaEmision: string;
  totalCentavos: number;
  lineas: LineaDeVentaRegistrada[];
}

/** La nota que la SAT rechazó dejó de rebajar el IVA; la cartera no cambia. Se publica tras confirmar. */
export class NotaDeVentaRechazadaSinEfecto extends EventoDominio<DatosDeNotaSinEfecto> {
  readonly nombre = 'libro-de-ventas.nota_rechazada_sin_efecto';

  constructor(datos: DatosDeNotaSinEfecto) {
    super(datos);
  }
}

export interface DatosDeAnulacion {
  documentoId: string;
  empresaId: string;
  destino: DestinoDeDocumentoDeVenta | null;
  /** La fecha de anulación: la de la SAT con esa causa, o la del registro interno; no cambia el período fiscal. */
  fechaDeAnulacion: string;
  /** El mes de la emisión (primer día): el débito anulado sale de ese mes, no del de la anulación. */
  periodo: string;
  fechaDeEmision: string;
  /** La contrapartida de la liquidación (`momento = 'anulacion'`); vacía si no hay o si queda «por clasificar». */
  liquidacion: LiquidacionEnEvento[];
  /** Lo que ya había entrado a la cartera, por clase: lo anula ella y el libro no lo revierte. */
  resueltoPorLaCartera: Array<{ clase: ClaseSinCartera; montoCentavos: number }>;
}

/** Un documento quedó anulado (sigue en el libro como rastro, con montos en cero). Se publica tras confirmar. */
export class DocumentoDeVentaAnulado extends EventoDominio<DatosDeAnulacion> {
  readonly nombre = 'libro-de-ventas.documento_anulado';

  constructor(datos: DatosDeAnulacion) {
    super(datos);
  }
}

export interface DatosDeEliminacion {
  documentoId: string;
  empresaId: string;
  destino: DestinoDeDocumentoDeVenta | null;
}

/** Un documento se eliminó del libro. Se publica tras confirmar. */
export class DocumentoDeVentaEliminado extends EventoDominio<DatosDeEliminacion> {
  readonly nombre = 'libro-de-ventas.documento_eliminado';

  constructor(datos: DatosDeEliminacion) {
    super(datos);
  }
}
