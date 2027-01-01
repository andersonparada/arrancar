import type { AvisoDelHecho } from '../../dominio/hechos/plan-de-hecho.js';
import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import type { EstadoDeHecho } from '../../dominio/hechos/estado-de-hecho.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  AjusteDeLoProducido,
  AjusteDeLoSalido,
  ComisionesConFactura,
  EventoParaRegla,
  OrigenDePartida,
} from '../../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../../dominio/partida.js';
import type { FiltroDeHechos, PaginaDeHechosDto } from '../dto/hecho.dto.js';

/** Lo que se sabe de un hecho ya anotado. */
export interface HechoGuardado {
  eventoId: string;
  estado: EstadoDeHecho;
  intentos: number;
  nombre: string;
  fechaDelHecho: string;
  errorCodigo: string | null;
  aperturaVista?: Date | null;
}

/** Lo que se anota de un evento procesado. */
export interface HechoPorAnotar {
  eventoId: string;
  nombre: string;
  fechaDelHecho: string;
  estado: EstadoDeHecho;
  errorCodigo?: string | null;
  errorDetalle?: string | null;
  avisoCodigo?: AvisoDelHecho | null;
  /** Sin dato se conserva la que tenía. */
  aperturaVista?: Date | null;
}

/** La bandeja de hechos de la empresa. La llave `(empresa, evento)` hace idempotente el procesamiento. */
export interface RepositorioDeHechos {
  /**
   * Toma el candado de la empresa para contabilizar, hasta que termine la transacción. Va antes de tocar períodos o el
   * correlativo: con un solo orden de bloqueos, un reproceso y una operación en línea no se esperan en círculo
   * (interbloqueo). Quien ya lo tiene lo vuelve a tomar sin esperar.
   */
  bloquearContabilizacion(): Promise<void>;
  /**
   * Busca el hecho de un evento tras tomar un candado de la transacción sobre ese evento: dos reprocesos a la vez no
   * lo contabilizan dos veces (el segundo espera, y al leer ya ve el estado que dejó el primero).
   */
  buscarBloqueando(eventoId: string): Promise<HechoGuardado | null>;
  /** Anota el hecho; si ya existía (un reproceso), lo actualiza y suma un intento. */
  anotar(hecho: HechoPorAnotar): Promise<void>;
  /** Cambia el estado de un hecho ya anotado en esta misma pasada (no suma intentos). */
  resolver(hecho: HechoPorAnotar): Promise<void>;
  /** Deja en el hecho lo que el contador debe revisar. */
  ponerAviso(eventoId: string, aviso: AvisoDelHecho): Promise<void>;
  /** Devuelve los hechos de esos eventos a `pendiente` (sin error) para que el reproceso los vuelva a contabilizar. */
  volverAPendiente(eventoIds: readonly string[]): Promise<void>;
  /**
   * Antes de armar otra vez, deja pendientes las anulaciones que dependen de lo que traiga la apertura: las que quedaron
   * por revisar y las de compras sin partida que nadie resolvió a mano.
   */
  reabrirLasAnulaciones(): Promise<void>;
  /**
   * Devuelve a `pendiente` los que quedaron `anterior_al_inicio` o `sin_partida`, salvo los resueltos a mano: se llama al
   * cambiar la fecha o el caso del inicio, que cambia lo que se contabiliza.
   */
  reabrirLosSinPartida(): Promise<void>;
}

export interface ConsultasDeHechos {
  listar(filtro: FiltroDeHechos): Promise<PaginaDeHechosDto>;
}

/**
 * Las llaves de los datos de un evento donde va el id del documento de origen: el documento del Libro de compras
 * (`documentoId`), el movimiento de Bancos (`movimientoId`), el costo asignado de Cultivos (`origenDocumentoId`), el
 * deterioro de Inventarios (`deterioroId`) y el recibo (`cobroId`) y la venta (`ventaId`) de Ventas y cobros.
 * Se compara la llave exacta, nunca el texto de los datos (un id en otra llave no cuenta).
 */
export const LLAVES_DEL_DOCUMENTO = [
  'documentoId',
  'movimientoId',
  'origenDocumentoId',
  'deterioroId',
  // Ventas y cobros: por ellas se halla la anulación de un recibo y el alta de lo anulado.
  'cobroId',
  'ventaId',
  'depositoId',
  'salidaId',
  // Los de Cultivos: sin ellos, una anulación que llega antes de contabilizar su alta se daría por resuelta.
  'laborId',
  'cargoId',
  'asignacionId',
  'compraYaContadaId',
  'repartoId',
  'perdidaId',
  'ajusteId',
  'aplicacionId',
  'cosechaId',
  'cierreId',
  'plantacionId',
  // Producción: el lote y su puesta al día; un recálculo reprocesado tras anular el lote no queda huérfano.
  'ordenId',
  'actualizacionId',
  // Activos fijos: sin ella no se halla el alta de una nota y la anulación de su exceso no la esperaría (CT-ORI-e).
  'mejoraId',
] as const;

/** Los eventos del registro que Contabilidad aún no resolvió, en el orden en que llegaron. */
export interface EventosPorProcesar {
  /** Sin hecho o con hecho `pendiente` o `con_error`, de los eventos de esos nombres, en orden de llegada. */
  pendientes(nombres: readonly string[], opciones: { limite: number; despuesDe?: number }): Promise<EventoParaRegla[]>;
  /** Los mismos eventos pendientes, sin límite, cuyos datos mencionan ese documento (la búsqueda es por su id). */
  pendientesDeDocumento(nombres: readonly string[], documentoId: string): Promise<EventoParaRegla[]>;
  /** Los eventos de esos nombres cuyos datos mencionan ese documento, resueltos o no, en orden de llegada. */
  queMencionan(nombres: readonly string[], documentoId: string): Promise<EventoConEstado[]>;
  /** Todos los eventos de esos nombres que llevan el documento en una de `LLAVES_DEL_DOCUMENTO`, resueltos o no, con el estado de su hecho (`null` si aún no lo tiene). */
  deDocumento(nombres: readonly string[], documentoId: string): Promise<EventoConEstado[]>;
  /** Lo mismo para varios documentos en una sola consulta. */
  deDocumentos(nombres: readonly string[], documentoIds: readonly string[]): Promise<EventoConEstado[]>;
  /** Los eventos con esos ids, en orden de llegada. */
  porIds(ids: readonly string[]): Promise<EventoParaRegla[]>;
  /** Todos los eventos de esos nombres cuyo dato `llave` vale `valor`, resueltos o no, en orden de llegada. */
  conDato(nombres: readonly string[], dato: { llave: string; valor: string }): Promise<EventoConEstado[]>;
  /**
   * Los eventos que descartaron, llevaron a un activo o devolvieron algo de una línea del libro, en orden de llegada. El
   * id de la línea va en la raíz de los datos o dentro de `costos` (CT-ORI-g).
   */
  clasificacionesDeLaLinea(lineaId: string): Promise<EventoParaRegla[]>;
}

/** Un evento del registro y el estado de su hecho. */
export interface EventoConEstado {
  evento: EventoParaRegla;
  estado: EstadoDeHecho | null;
  /** Por qué está `con_error`. */
  errorCodigo?: string | null;
  /** El contador lo dio por resuelto con su partida (o sin necesitarla). */
  resueltoAMano?: boolean;
}

/** Busca la cuenta del enlace de un rol: el de su llave y, si no hay (y se permite), el general del rol. */
export interface ResolutorDeEnlaces {
  cuentaDe(rol: RolDeCuenta, llave: string | null, soloLlavePropia?: boolean): Promise<string | null>;
}

/** Del proveedor de Terceros: su tercero (el auxiliar de la línea) y su categoría (la llave del enlace de Proveedores). */
export interface DatosDeProveedor {
  terceroId: string;
  categoriaId: string | null;
}

export interface ProveedoresParaPartidas {
  /** Los que existen; los demás no vienen. */
  de(ids: readonly string[]): Promise<Map<string, DatosDeProveedor>>;
  /** El tercero de cada cliente que exista. */
  tercerosDeClientes(ids: readonly string[]): Promise<Map<string, string>>;
}

/** Las partidas automáticas vigentes de un documento de otro módulo. */
export interface PartidasDeOrigen {
  /**
   * Las contabilizadas del origen que no son reversas, ni están reversadas, bloqueadas hasta el fin de la transacción:
   * lo que un hecho de cancelación todavía puede deshacer.
   */
  vigentesDe(origen: OrigenDePartida): Promise<Partida[]>;
  /** Lo mismo de varios documentos en una sola consulta. */
  vigentesDeVarios(origenes: readonly OrigenDePartida[]): Promise<Partida[]>;
  /**
   * Si la partida que asentó ese hecho se anuló a partir de `desde`, o sea que seguía viva en ese momento. Con el
   * momento en que se anuló el documento, dice si se registró tarde y el contador nunca la puso en su partida: la que
   * el rearme anuló antes sí la agregó a la suya.
   */
  tuvoPartidaAnulada(eventoId: string, desde: Date): Promise<boolean>;
}

/** Las decisiones de la empresa que cambian cómo se contabiliza un hecho. */
export interface PoliticasDeContabilizacion {
  comisionesConFactura(operador: Operador): Promise<ComisionesConFactura>;
  ajusteDeLoSalido(operador: Operador): Promise<AjusteDeLoSalido>;
  ajusteDeLoProducido(operador: Operador): Promise<AjusteDeLoProducido>;
  /** Según sus datos fiscales; `null` si no los tiene. Se llama dentro de la unidad de trabajo. */
  tipoDePersona(operador: Operador): Promise<'individual' | 'juridica' | null>;
}

/** Qué días admiten escribir. */
export interface CalendarioContable {
  /** El primer día en que se puede escribir desde `fecha`: ella misma si su mes está abierto, o el 1 del siguiente mes abierto. */
  primerDiaAbierto(fecha: string): Promise<string>;
  /** Los ejercicios cuyo período 13 está cerrado o es definitivo. */
  ejerciciosCerrados(): Promise<Set<number>>;
}
