import type {
  CambioAutorizado,
  CausaDeDevolucion,
  EstadoDeAutorizacion,
  TipoDeAutorizacion,
} from '../../dominio/embargos/datos-de-autorizacion.js';
import type { ClaseDeDescuento } from '../../dominio/datos-de-descuento.js';
import type { DevolucionAutorizada } from '../../dominio/embargos/devolucion.js';
import type { DatosDeResolucion } from '../../dominio/embargos/resolucion.js';

/** Lo que de una línea de recibo se pide devolver; el dinero, en centavos. */
export interface LineaPorDevolver {
  lineaDeReciboId: string;
  monto: number;
  retenido: number;
  correcto: number;
  /** Lo que hoy tomaría cada orden en ese recibo. */
  rehecho: Record<string, number>;
}

/** Lo que se mide y se guarda para devolver lo retenido de un embargo. La base repite estas medidas al escribir. */
export interface ConsultasDeDevoluciones {
  /** El candado de las retenciones (§43.4): la persona, la orden y sus recibos, en ese orden. */
  bloquear(descuentoId: string): Promise<void>;
  /** Las devoluciones autorizadas de la orden, con lo que les queda por reintegrar. */
  autorizadas(descuentoId: string): Promise<DevolucionAutorizada[]>;
  autorizada(autorizacionId: string): Promise<DevolucionAutorizada | null>;
  /** Lo que de esa autorización hoy puede salir, en centavos, sin contar el reintegro `sinReintegroId`. */
  devolvibleDe(autorizacionId: string, sinReintegroId?: string | null): Promise<number>;
  /** ¿Hay algo retenido que no se devuelve porque otra orden, o una de no pagar, lo alcanza? */
  retenidoPorOtraOrden(descuentoId: string): Promise<boolean>;
  /** La fecha más antigua con que puede salir un reintegro de esa autorización. */
  fechaMinima(autorizacionId: string): Promise<string>;
  /** Las guarda en la misma transacción en que se pide la devolución. */
  guardarLineas(orden: UbicacionDeOrden, autorizacionId: string, lineas: readonly LineaPorDevolver[]): Promise<void>;
  lineasDe(autorizacionId: string): Promise<LineaPorDevolver[]>;
  /** ¿La persona tiene ese día una relación vigente que todavía no se liquidó con un finiquito aprobado o pagado? */
  trabajaAun(trabajadorId: string, fecha: string): Promise<boolean>;
  /**
   * Reabre la orden cerrada como cubierta si la devolución la deja con saldo, o la vuelve a cerrar; devuelve cómo estaba
   * antes, o nulo si no cambió.
   */
  ajustarCierre(descuentoId: string): Promise<Record<string, unknown> | null>;
}

/** La ubicación de la orden, que sus resoluciones y autorizaciones copian. */
export interface UbicacionDeOrden {
  empresaId: string;
  descuentoId: string;
  localidadId: string;
  grupoDePagoId: string;
}

export interface ResolucionRegistrada extends DatosDeResolucion {
  id: string;
  descuentoId: string;
  anulada: boolean;
  motivoDeAnulacion: string | null;
  /** Si favorece a la orden de su ficha; nulo si no nombra otras. */
  favoreceAEsta: boolean | null;
  /** Las órdenes que nombra, además de la de su ficha. */
  otrasOrdenes: { descuentoId: string; favorecida: boolean }[];
}

export interface RepositorioDeResoluciones {
  agregar(resolucion: ResolucionRegistrada, ubicaciones: readonly UbicacionDeOrden[]): Promise<void>;
  /** Con la fila bloqueada hasta el final de la transacción. */
  bloquear(resolucionId: string): Promise<ResolucionRegistrada | null>;
  anular(resolucionId: string, motivo: string): Promise<void>;
  obtener(resolucionId: string): Promise<ResolucionRegistrada | null>;
  /** Las que nombran la orden, también las anuladas (no sirven para nada), la más reciente primero. */
  deLaOrden(descuentoId: string): Promise<ResolucionRegistrada[]>;
}

export interface AutorizacionDeEmbargo {
  id: string;
  descuentoId: string;
  tipo: TipoDeAutorizacion;
  resolucionId: string | null;
  monto: string | null;
  /** La línea y lo que de ella estaba en disputa al pedir; solo en las liberaciones. */
  lineaDeReciboId: string | null;
  enDisputaMedido: string | null;
  /** La orden que recibe lo reasignado. */
  ordenDestinoId: string | null;
  /** El dato de antes y el que se pide; solo en lo que cambia datos. */
  cambio: CambioAutorizado | null;
  /** La devolución o liberación que se pide retirar. */
  dejaSinEfectoAId: string | null;
  /** Por qué se devuelve de más y el documento que lo respalda (también en una corrección de la orden). */
  causa: CausaDeDevolucion | null;
  documentoDeRespaldo: string | null;
  motivo: string;
  estado: EstadoDeAutorizacion;
  solicitadaPor: string;
  solicitadaEn: string;
  resueltaPor: string | null;
  resueltaEn: string | null;
  motivoDeResolucion: string | null;
}

export interface NuevaSolicitud extends UbicacionDeOrden {
  id: string;
  tipo: TipoDeAutorizacion;
  motivo: string;
  resolucionId?: string | null;
  monto?: string | null;
  lineaDeReciboId?: string | null;
  enDisputaMedido?: string | null;
  ordenDestinoId?: string | null;
  cambio?: CambioAutorizado | null;
  dejaSinEfectoAId?: string | null;
  causa?: CausaDeDevolucion | null;
  documentoDeRespaldo?: string | null;
}

export interface RepositorioDeAutorizaciones {
  solicitar(solicitud: NuevaSolicitud): Promise<void>;
  obtener(autorizacionId: string): Promise<AutorizacionDeEmbargo | null>;
  listar(estado: EstadoDeAutorizacion | null): Promise<AutorizacionDeEmbargo[]>;
  /** Autorizada, rechazada o retirada: quién y cuándo los pone la base. */
  resolver(
    autorizacionId: string,
    datos: { estado: EstadoDeAutorizacion; motivo: string | null; documentoRevisado: boolean | null },
  ): Promise<void>;
  /** ¿Algo calculado mientras estaba pedida quedó en disputa? Retirarla no lo suelta; rechazarla, sí. */
  frenadoMientrasEstabaPedida(autorizacionId: string): Promise<boolean>;
  dejarSinEfecto(autorizacionId: string): Promise<void>;
  /** ¿Hay una solicitud de ese tipo para la orden esperando respuesta? */
  hayPendiente(descuentoId: string, tipo: TipoDeAutorizacion): Promise<boolean>;
}

/** Columnas del descuento con los nombres de la base, como las guarda una solicitud. */
export type ColumnasDeLaOrden = Record<string, unknown>;

/**
 * Lo que la base dice de la segunda persona sobre un embargo (§43.3 c): es la misma regla que sus disparadores, así que
 * el caso de uso no la repite.
 */
export interface ReglasDeSegundaPersona {
  /** El candado de las retenciones (§43.4), antes de bloquear la fila del descuento o la de la resolución. */
  bloquear(...descuentoIds: string[]): Promise<void>;
  /** El candado de la persona antes de registrar una orden suya: dos altas a la vez no se verían entre sí. */
  bloquearPersona(trabajadorId: string): Promise<void>;
  /** Qué autorizaciones pide dejar la orden con esas columnas; vacío si se hace directo. */
  tiposPorAutorizar(descuentoId: string, nuevo: ColumnasDeLaOrden): Promise<TipoDeAutorizacion[]>;
  /** ¿Queda antes que otra que todavía cuenta? */
  necesitaAltaAnterior(descuentoId: string): Promise<boolean>;
  /** ¿Siguen valiendo lo que decía la solicitud? */
  siguenIguales(descuentoId: string, anterior: ColumnasDeLaOrden): Promise<boolean>;
  /** Escribe las columnas autorizadas; la base vuelve a comparar. */
  aplicar(descuentoId: string, nuevo: ColumnasDeLaOrden): Promise<void>;
}

/** Lo que la bandeja dice de cada solicitud además de sus datos: de quién es la orden y quién pidió. */
export interface ContextoDeAutorizacion {
  trabajadorNombre: string;
  clase: ClaseDeDescuento;
  juzgado: string | null;
  expediente: string | null;
  solicitadaPorNombre: string;
  /** Quién registró la orden y lo retenido de ella que no se ha entregado: lo ve quien va a decidir. */
  ordenRegistradaPorNombre: string | null;
  retenidoSinEntregar: string;
  resueltaPorNombre: string | null;
  /** El usuario que registró la resolución que la sustenta. */
  resolucionRegistradaPor: string | null;
}

export interface ConsultasDeLaBandeja {
  /** Por el id de cada solicitud. */
  contexto(autorizaciones: readonly AutorizacionDeEmbargo[]): Promise<Map<string, ContextoDeAutorizacion>>;
}
