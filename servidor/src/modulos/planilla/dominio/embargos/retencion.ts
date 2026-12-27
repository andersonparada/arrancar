/** Lo retenido por una línea de un recibo para entregarlo a un tercero, y con qué se decide cuánto se puede pagar. */
import type { ReciboMedido } from '../calculo/disputa-al-pagar.js';
import type { OrdenParaMedir } from '../calculo/orden-para-medir.js';
import type { ClaseDeDescuento } from '../datos-de-descuento.js';
import type { OficioDeAlimentos } from './alimentos-posteriores.js';
import type { EntregaOrdenada } from './datos-de-orden.js';

/** Lo que de una línea salió, o está autorizado a salir, con una resolución, y las órdenes que ella nombra. */
export interface LiberacionDeLaLinea {
  monto: number;
  nombradas: readonly string[];
  /** Lo que de esa autorización todavía no se ha pagado, si sigue sirviendo. */
  porPagar?: PorPagarDeUnaLiberacion | undefined;
  /** Si es lo que pasó a otra orden, la autorización del traslado. */
  reasignacionId?: string | undefined;
}

export interface PorPagarDeUnaLiberacion {
  autorizacionId: string;
  monto: number;
  /** La autorizó quien pregunta: no puede pagarla. */
  propia: boolean;
}

/** Una línea retenida. El dinero, en centavos. */
export interface LineaRetenida {
  lineaId: string;
  descuentoId: string;
  clase: ClaseDeDescuento;
  trabajadorId: string;
  reciboId: string;
  planillaId: string;
  periodoDesde: string;
  periodoHasta: string;
  fechaDeDevengo: string;
  monto: number;
  /** Lo mínimo en disputa (`planilla.piso_de_disputa`): la aplicación puede subirlo y nunca bajarlo. */
  piso: number;
  /** Otro embargo la alcanza: lo devuelto no se le resta. */
  huboOtro: boolean;
  trasElCese: boolean;
  /** Lo devuelto y por devolver al trabajador que sale de esta línea (embargos). */
  devuelto: number;
  /** El recibo ya se pagó al trabajador. */
  cobrado: boolean;
  /** De qué fuentes del finiquito salió, en centavos; nulo en un recibo ordinario. */
  repartoPorFuente: { indemnizacion: number } | null;
  /** Lo que de esta línea pasó a otra orden. */
  reasignadoHacia: readonly { descuentoId: string; monto: number }[];
  /** Otra persona ya aclaró la duda que la frenaba: rige la medida de hoy. */
  aclarada: boolean;
  /** Solo al medir lo liberable tras el cese: su orden pide lo que pidió al calcular. */
  comoAlCalcular?: boolean;
  /** Lo pagado con pagos vigentes, sin liberación y con ella. */
  pagadoLibre: number;
  pagadoLiberado: number;
  /** La parte de `pagadoLiberado` que pasó a otra orden. */
  reasignado: number;
  /** Lo autorizado a liberar que todavía sirve y no se ha pagado. */
  liberable: number;
  /** Lo liberado pagado o que todavía sirve, por liberación, con las órdenes de una resolución sin anular. */
  liberaciones: readonly LiberacionDeLaLinea[];
  /** Lo que quien pregunta ya había hecho sobre este dinero (`planilla.coincidencias_al_pagar`). */
  coincidencias: string[];
}

/** Lo que de una orden frena o bloquea lo retenido. */
export interface OrdenDeLaRetencion {
  descuentoId: string;
  porCompletar: boolean;
  entregaOrdenada: EntregaOrdenada | null;
  /** Está cerrada, o por cerrar, por error de registro. */
  porError: boolean;
  /** El destino de lo retenido según la última resolución de su ficha que lo diga. */
  destino: string | null;
  detieneTodo: boolean;
  /** Lo que una orden de no pagar manda que quede sin entregar (centavos). */
  detenido: number;
  /** Hay una solicitud suya, que cambia lo que retiene, esperando a otra persona. */
  porAutorizar: boolean;
  /** Desde cuándo dejó de regir; nulo si sigue. */
  cese: string | null;
  /** Está cerrada por error de registro con la confirmación de otra persona. */
  errorConfirmado: boolean;
  /** Un levantamiento sin anular la nombra en su ficha. */
  levantada: boolean;
  /** Otra resolución, posterior al levantamiento, manda entregar al acreedor o al juzgado. */
  entregaPosterior: boolean;
  /** Lo retenido menos el total ordenado y lo ya comprometido a devolver; negativo o nulo si no hay exceso. */
  sobreElTotal: number | null;
  /** El oficio de unos alimentos, como está hoy y como quedaría con cada cambio por autorizar. */
  oficios: OficioDeAlimentos[];
}

/** Lo que de una persona hace falta para saber qué se puede entregar de lo que se le retuvo. */
export interface RetencionesDeUnaPersona {
  lineas: LineaRetenida[];
  ordenes: ReadonlyMap<string, OrdenDeLaRetencion>;
  /** La foto de cada recibo; sin ella, o con una versión que no se conoce, manda el piso. */
  recibos: ReadonlyMap<string, ReciboMedido>;
  /** Las órdenes de la persona como están hoy, vistas desde la planilla de cada recibo. */
  paraMedir: ReadonlyMap<string, readonly OrdenParaMedir[]>;
  /** Lo devuelto y por devolver al trabajador, por descuento (centavos). */
  devuelto: ReadonlyMap<string, number>;
}

export type MotivoDeAviso = 'alimentos_posteriores' | 'otra_orden_de_alimentos' | 'sin_medir';

/** Lo medido de una línea. */
export interface MedidaDeLaLinea {
  /** Lo devuelto al trabajador que le toca a esta línea. */
  devuelto: number;
  /** Lo que no se puede entregar sin liberación. */
  enDisputa: number;
  avisos: MotivoDeAviso[];
  /** Unos alimentos que no corrieron en el recibo frenan algo de la línea según su oficio. */
  frenadaPorAlimentos?: 'por_aclarar' | 'lo_alcanzan';
}
