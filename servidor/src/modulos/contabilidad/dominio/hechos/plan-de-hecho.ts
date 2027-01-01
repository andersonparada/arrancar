import type { ErrorEsperado } from '../../../core/compartido/dominio/errores.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../../core/compartido/dominio/fecha-local.js';
import type { PendienteQueResuelve } from './pendiente-que-resuelve.js';
import type { ReservaDeLecturaEnLinea, RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import type { AvisoDelHecho } from './avisos-del-hecho.js';
import type { CostoConFechaPropia } from './costo-con-fecha.js';
import type { CostoDependiente } from './costo-dependiente.js';
import type { DependenciaDelOrigen } from './dependencia-del-origen.js';
import type { HallazgoDeSalida, SalidaDePuente, VueltaDePuente } from './salidas-de-la-puente.js';

/** De qué documento sale una partida: su recurso (`<modulo>.<plural>`) y su id. Con él se cancela o se reversa. */
export interface OrigenDePartida {
  modulo: string;
  documentoId: string;
}

/** Una línea de la partida por armar, con la cuenta por buscar según el rol y su llave. Los montos van en centavos. */
export interface LineaPlanificada {
  rol: RolDeCuenta;
  /** La llave del enlace (regla de retención, concepto, cuenta bancaria…); nula = el enlace general del rol. */
  llave?: string | null;
  debe: number;
  haber: number;
  descripcion?: string | null;
  /** El proveedor de Terceros: da el tercero de la línea y, en `proveedores`, la categoría que es llave del enlace. */
  proveedorId?: string | null;
  /** El cliente de Terceros: da el tercero de la línea. */
  clienteId?: string | null;
  /** El tercero de la línea cuando no es un proveedor (el trabajador, el custodio, el beneficiario de una retención). */
  terceroId?: string | null;
  cuentaBancariaId?: string | null;
  documentoId?: string | null;
  /** Dónde ocurrió (centro de costo): la depreciación lleva la ubicación del activo. */
  localidadId?: string | null;
  departamentoId?: string | null;
  /** Una lectura reservada: sin el permiso, el tercero de la línea se oculta y se muestra la referencia (P-14). */
  reserva?: ReservaDeLecturaEnLinea | null;
  /** La cuenta general del rol no sirve para esta llave: sin enlace propio se usa la alternativa o falta el enlace. */
  soloLlavePropia?: boolean;
  /** Si el enlace del rol no existe (ni el general), la línea usa este rol: así `iva_no_acreditable` va al costo. */
  alternativa?: { rol: RolDeCuenta; llave?: string | null };
  /** La cuenta ya conocida (la que usó la partida de su origen o la que se deshace): no se busca por el rol. */
  cuentaId?: string;
  /** La cuenta es la que abonó la partida vigente de ese origen (la nota de Bancos que un cobro liga). */
  cuentaAbonadaPor?: OrigenDePartida;
  /** Los documentos cuya partida corrige esta línea, en el orden en que se buscan (un recálculo de costo). */
  corrigeA?: OrigenDePartida[];
  /** En una reclasificación, lo que sale: se quita de la cuenta que de verdad lo recibió. */
  sale?: boolean;
  /**
   * Lo que la línea guarda cuando la cuenta ya es conocida y no es el `rol` de arriba (CT-ORI-m): los de la línea de
   * donde salió. `null`: la original no guardaba ninguno.
   */
  funcion?: FuncionDeLinea | null;
  /** La contrapartida de un costo manual con su fecha: si es de un año anterior, va a ajustes (CT-ORI-l). */
  costoConFecha?: CostoConFechaPropia;
}

/** El rol y la llave del enlace que dio la cuenta de una línea. */
export interface FuncionDeLinea {
  rol: RolDeCuenta;
  llave: string | null;
}

export interface PartidaPlanificada {
  fechaDelHecho: string;
  /** La partida no se asienta antes de esta fecha: la de la que corrige (CT-ORI-m). */
  noAntesDe?: string;
  glosa: string;
  origen: OrigenDePartida;
  lineas: LineaPlanificada[];
  /** Las líneas si el hecho, anterior al inicio, se registra con la apertura ya armada; sin ellas, las mismas. */
  lineasSiLlegaTarde?: LineaPlanificada[];
  /**
   * Una reclasificación entre cuentas: las líneas con la misma cuenta se compensan y, si no queda nada (los conceptos
   * nuevo y viejo van a la misma cuenta), no hay partida.
   */
  soloSiCambiaDeCuenta?: boolean;
  /** Cambia el concepto de un movimiento ya contabilizado (CT-ORI-n): pesa el año de su partida. */
  reclasificaElMovimiento?: boolean;
  /**
   * La reclasificación no cambia de concepto, solo de quién es (CT-TER-B): entra a las mismas cuentas de donde sale.
   */
  soloElTercero?: boolean;
  /** Cómo se protege lo que caiga en la cuenta de retenciones a terceros (CT-TER-B, P-14). */
  retenciones?: { glosa: string; referencia: string };
  /**
   * Solo se contabiliza si el origen tiene partidas vigentes: un movimiento anulado, revertido, o anterior al inicio de la
   * contabilidad (nunca tuvo partida) no se reclasifica; el hecho queda `sin_partida`.
   */
  soloConPartidaVigente?: boolean;
  /** Quita lo que la apertura trajo: al rearmar se anula y se vuelve a hacer (CT-ORI-h). */
  deLoRecogido?: boolean;
  /** Corrige o completa su origen, no es su alta: quien busca el alta de un documento la ignora. */
  accesoria?: boolean;
  /** El Haber por rol de caja usa la cuenta que abonó la partida vigente de ese origen; sin ella, la del enlace. */
  cajaDelOrigen?: OrigenDePartida;
  /**
   * Reclasificación cuyo Haber usa las cuentas que cargaron las líneas con esta marca (su descripción) en las partidas
   * vigentes del propio origen (`lineasDesdeElOrigen`).
   */
  haberDelOrigen?: ReclasificacionDeGasto;
  /** El Haber depende de dónde quedó contabilizado el documento de origen (costo asignado a Cultivos): lo decide el procesador. */
  segunElOrigen?: DependenciaDelOrigen;
  /** Lo pone quien completa la partida según el origen. */
  aviso?: AvisoDelHecho;
  /** Igual: por qué revisar el hecho si al final no queda partida. */
  motivoSinPartida?: string;
  /** Saca costo de la puente de compras de activos a resultados (CT-ORI-g). */
  salidaDePuente?: SalidaDePuente;
  /** Deshace una salida de la puente: las líneas salen de la partida que hubo (CT-ORI-g). */
  inversaDe?: VueltaDePuente;
}

/** El gasto que un soporte o un acta mueve, y lo que se dice si quedó en la contabilidad de otro año (CT-ORI-m, H1). */
export interface ReclasificacionDeGasto {
  marca: string;
  avisoDeEjercicioAnterior: AvisoDelHecho;
  /** La del faltante o la pérdida: solo se usa si no hay partida que diga el año. */
  fechaDelOrigen: string;
}

/** Qué cuentas cambian en la reversa de un documento anulado cuando ya no se puede cancelar (V-5). */
export interface AjustesDeReversa {
  /** El IVA ya se usó en una declaración presentada: la reversa no lo acredita, va a `iva_por_rectificar`. */
  periodoDeclarado: boolean;
  /** Lo que salió del banco sigue fuera de él (cheque desligado): la reversa no lo devuelve, va a la transitoria. */
  bancoALaTransitoria?: boolean;
  /** Lo que un cheque ligado tarde llevó a la transitoria vuelve al banco: el id de su cuenta bancaria. */
  transitoriaAlBanco?: string;
}

/** Cómo se deshace lo ya contabilizado de un origen. */
export type FormaDeCancelacion =
  /** El hecho «nunca existió»: se anula la partida. Con el período cerrado es veto, o reversa si `sinVeto`. */
  | { forma: 'cancelar'; sinVeto: boolean; ajustes?: AjustesDeReversa }
  /** Se reversa con la fecha del evento (el primer día abierto si cae en un período cerrado). */
  | { forma: 'reversar'; ajustes?: AjustesDeReversa };

export interface CancelacionPlanificada {
  fechaDelHecho: string;
  origen: OrigenDePartida;
  cancelacion: FormaDeCancelacion;
  /** Por qué: el motivo que queda en la partida y en la auditoría. */
  motivo: string;
  /** Lo que, si sigue vigente, impide deshacer (CT-ORI). */
  costoDependiente?: CostoDependiente;
  /** Qué hacer si no hay partida que deshacer porque el alta la recogió la apertura. */
  siLoRecogioLaApertura?: SiLoRecogioLaApertura;
  /** Un evento que debe estar ya resuelto antes de deshacer: si no, este espera (las dos partidas o ninguna). */
  requiereAntes?: { evento: string; llave: string; valor: string };
}

/**
 * El alta quedó `anterior_al_inicio` (sin partida): deshacerla no es «nada», porque sus saldos están en la apertura. O se
 * hace una partida que la corrige, o queda un pendiente visible para el contador (`porRevisar`).
 */
export interface SiLoRecogioLaApertura {
  alta: { evento: string; llave: string; valor: string };
  salida: { partida: PartidaPlanificada } | { porRevisar: () => ErrorEsperado };
}

export type { AvisoDelHecho };

export type { PendienteQueResuelve };

/** Lo que una regla decide hacer con un evento. */
export type PlanDeHecho =
  /** `reprocesar`: el hecho completa un dato de otro evento, que se vuelve a contabilizar si estaba esperándolo. */
  | {
      tipo: 'sin_partida';
      fechaDelHecho: string;
      resuelve?: PendienteQueResuelve;
      aviso?: AvisoDelHecho;
      reprocesar?: HallazgoDeSalida;
    }
  | { tipo: 'partida'; partida: PartidaPlanificada }
  | { tipo: 'cancelacion'; cancelacion: CancelacionPlanificada }
  /** Corregir un hecho: se deshace lo anterior (anulando o reversando, sin veto) y se contabiliza como quedó. */
  | { tipo: 'correccion'; cancelacion: CancelacionPlanificada; partida: PartidaPlanificada }
  /** Varias partidas de un mismo hecho (fechas u orígenes distintos): se contabilizan todas o ninguna. */
  | { tipo: 'partidas'; partidas: PartidaPlanificada[] }
  /** Todavía no hay regla para este movimiento (o para este caso): queda `con_error` y se puede resolver a mano. */
  | { tipo: 'sin_regla'; fechaDelHecho: string; detalle: string; codigo?: string }
  /**
   * La regla sabe la partida pero todavía no se asienta (espera otro paso): el hecho queda `con_error` con su código,
   * visible y reprocesable, y cuenta como el alta de su origen.
   */
  | { tipo: 'en_espera'; codigo: string; detalle: string; partidas: PartidaPlanificada[] };

/** Lo que el sistema sabe de la empresa y las reglas necesitan para decidir. */
export interface ContextoDeReglas {
  /** Fecha de inicio de la contabilidad. */
  fechaDeInicio: string;
  /** Fecha de inicio vigente de la empresa (carga inicial); `null` si aún no la tiene. */
  inicioDeLaEmpresa: string | null;
  /**
   * Cuándo se armaron las aperturas de los módulos (`null` si aún no): lo anterior al inicio que se registra después de
   * ese momento no lo tenían, así que se contabiliza con fecha = inicio (§3.6); lo registrado antes lo recogió la apertura.
   */
  aperturaArmadaEn: Date | null;
  /** Todas las veces que se armó, también las que ya se cancelaron. */
  armadosDeLaApertura?: readonly Date[];
  /** Los ejercicios cuyo período 13 está cerrado o es definitivo. */
  ejerciciosCerrados: ReadonlySet<number>;
  /** CT-P15: cómo se contabiliza la comisión del banco que trae factura FEL (variable de empresa). */
  comisionesConFactura: ComisionesConFactura;
  /** A dónde va la parte ya salida de un costo adicional o rebaja, para el evento que no la trae congelada. */
  ajusteDeLoSalido: AjusteDeLoSalido;
  /** Sin él, la variación de quien lo produjo (su predeterminado). */
  ajusteDeLoProducido?: AjusteDeLoProducido;
  /** Qué es la empresa: decide las cuentas del dinero que saca o pone el dueño. `null`: sin datos fiscales. */
  tipoDePersona?: 'individual' | 'juridica' | null;
}

export type AjusteDeLoSalido = 'segun_destino' | 'costo_de_ventas';
export type AjusteDeLoProducido = 'variacion' | 'cuenta_del_destino';

/** `por_libro_de_compras`: la nota se liga a la factura y esta hace la partida; `por_bancos`: la nota hace su partida sin crédito fiscal. */
export type ComisionesConFactura = 'por_libro_de_compras' | 'por_bancos';

/** Un evento tal como se guardó en el registro. */
export interface EventoParaRegla {
  id: string;
  nombre: string;
  version: number;
  datos: object;
  ocurridoEn: Date;
  /** El orden de llegada al registro; sirve de cursor al reprocesar. */
  numero?: number;
  /** La apertura armada con la que su hecho se procesó en línea (`despuesDeArmar`). */
  aperturaVista?: Date | null;
}

/** Una estrategia por nombre de evento (patrón Strategy): decide qué hacer con él, sin tocar la base. */
export interface ReglaDeHecho {
  readonly nombres: readonly string[];
  /** @throws VersionNoSoportada, HechoIncompleto y los demás errores esperados de Contabilidad: el hecho queda con error. */
  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho;
}

/** La fecha del hecho que el plan contabiliza. */
export function fechaDelPlan(plan: PlanDeHecho): string {
  if (plan.tipo === 'partida' || plan.tipo === 'correccion') return plan.partida.fechaDelHecho;
  if (plan.tipo === 'partidas' || plan.tipo === 'en_espera')
    return plan.partidas.map(({ fechaDelHecho }) => fechaDelHecho).sort()[0]!;
  if (plan.tipo === 'cancelacion') return plan.cancelacion.fechaDelHecho;
  return plan.fechaDelHecho;
}

/**
 * Las partidas del plan que son el alta de su origen: no lo son las accesorias ni las que solo se arman sobre una vigente
 * (reclasificaciones). Un hecho en espera cuenta: su partida existe aunque todavía no se asiente. También la de una
 * corrección que cambia de origen (`partidasDelPlan`).
 */
export function partidasDeAlta(plan: PlanDeHecho): PartidaPlanificada[] {
  return partidasDelPlan(plan).filter((partida) => !partida.accesoria && !partida.soloConPartidaVigente);
}

/**
 * Las partidas que arman un origen con el plan: ninguna la cancelación ni el plan sin partida. La de una corrección solo
 * cuenta si su origen es otro que el que cancela (el saldo inicial crea un movimiento nuevo): con el mismo origen
 * (Bancos) el alta sigue siendo la original.
 */
export function partidasDelPlan(plan: PlanDeHecho): PartidaPlanificada[] {
  if (plan.tipo === 'partidas' || plan.tipo === 'en_espera') return plan.partidas;
  if (plan.tipo === 'correccion')
    return mismoOrigen(plan.partida.origen, plan.cancelacion.origen) ? [] : [plan.partida];
  return plan.tipo === 'partida' ? [plan.partida] : [];
}

/** Si dos partidas salen del mismo documento. */
export function mismoOrigen(uno: OrigenDePartida, otro: OrigenDePartida): boolean {
  return uno.modulo === otro.modulo && uno.documentoId === otro.documentoId;
}

/** La fecha del día en que ocurrió el evento (para lo que no trae fecha propia). */
export function fechaDeOcurrencia(evento: EventoParaRegla): string {
  return fechaLocalEn(evento.ocurridoEn, ZONA_HORARIA_POR_OMISION);
}

/** Los datos del evento con el tipo que declara su contrato. */
export function datosDelEvento<Datos>(evento: EventoParaRegla): Datos {
  return evento.datos as Datos;
}
