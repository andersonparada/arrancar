import type { PendienteDelEjercicio } from '../../../core/contratos/contabilidad.contratos.js';
import type { Conciliatoria, CorteDeConciliatorias } from '../../dominio/cierre/conciliatorias.js';
import type { CostosDeProduccionDelMes } from '../../dominio/cierre/costos-de-produccion.js';
import type { ResultadosDeLaApertura } from '../../dominio/cierre/resultados-de-la-apertura.js';
import type { CorregidoDespues } from '../../dominio/cierre/lo-corregido-despues.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { AvisoDeCierreDeModulo, RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import type { AvisoDelHecho } from '../../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../../dominio/partida.js';
import type { ClaveDePeriodo, EstadoDePeriodo, MotivoDePeriodoDefinitivo, Periodo } from '../../dominio/periodo.js';

/** Con qué se cerró un mes: quién, cuándo, lo que se revisó y el motivo (si lo hubo). */
export interface ConstanciaDeCierre {
  cerradoEn: Date;
  cerradoPor: string | null;
  motivoDeCierre: string | null;
  /** La revisión que quedó guardada: `{ hallazgos, cifras, huella }`. */
  revision: unknown;
}

/** Un período bloqueado para cerrarlo o reabrirlo, con la constancia de su último cierre si la tiene. */
export interface PeriodoBloqueado {
  periodo: Periodo;
  constancia: ConstanciaDeCierre | null;
}

/** Un período tal como lo lista la pantalla. */
export interface PeriodoListado extends ClaveDePeriodo {
  desde: string;
  hasta: string;
  estado: EstadoDePeriodo;
  vecesReabierto: number;
  definitivoPor: MotivoDePeriodoDefinitivo | null;
  cerradoEn: Date | null;
  cerradoPor: string | null;
  motivoDeCierre: string | null;
}

/** Lo que se guarda en el período al cerrarlo. */
export interface DatosDelCierre {
  usuarioId: string;
  ahora: Date;
  revision: unknown;
  motivo: string | null;
}

/** Cerrar y reabrir períodos; la seguridad por empresa (RLS) limita lo que se ve y se escribe. */
export interface PeriodosDelCierre {
  /** Crea, abiertos, los meses de la lista que todavía no existen (nacen al necesitarlos). */
  asegurarMeses(claves: readonly ClaveDePeriodo[]): Promise<void>;
  /** El período bloqueado hasta el fin de la transacción (`for update`); `null` si nunca se necesitó. */
  bloquear(clave: ClaveDePeriodo): Promise<PeriodoBloqueado | null>;
  /** El mes más antiguo del ejercicio, anterior a `clave`, que sigue abierto. */
  primerAbiertoAnterior(clave: ClaveDePeriodo): Promise<ClaveDePeriodo | null>;
  /** El último período que ya no está abierto (por ejercicio y mes), de cualquier ejercicio. */
  ultimoNoAbierto(): Promise<ClaveDePeriodo | null>;
  marcarCerrado(clave: ClaveDePeriodo, datos: DatosDelCierre): Promise<void>;
  /** Vuelve a abierto: borra la constancia del cierre y suma una reapertura. */
  marcarReabierto(clave: ClaveDePeriodo): Promise<void>;
  /** Lo deja definitivo por la impresión de un libro (solo desde `cerrado`; uno que ya es definitivo no cambia). */
  marcarDefinitivo(clave: ClaveDePeriodo, impresionId: string): Promise<void>;
  listar(): Promise<PeriodoListado[]>;
}

/** Lo que movió una cuenta en un período, en centavos. */
export interface SaldoDeCuentaEnElPeriodo {
  cuentaId: string;
  debeCentavos: number;
  haberCentavos: number;
}

/** Los saldos por cuenta de cada mes cerrado (`contabilidad.saldos_de_periodo`). */
export interface SaldosDePeriodo {
  /** Lo que movieron las partidas contabilizadas del período, por cuenta (aún sin guardar). */
  calcular(clave: ClaveDePeriodo): Promise<SaldoDeCuentaEnElPeriodo[]>;
  guardar(clave: ClaveDePeriodo, saldos: readonly SaldoDeCuentaEnElPeriodo[]): Promise<void>;
  /** Los que quedaron guardados al cerrar. */
  obtener(clave: ClaveDePeriodo): Promise<SaldoDeCuentaEnElPeriodo[]>;
  borrar(clave: ClaveDePeriodo): Promise<void>;
}

/** El número de Diario en orden de fecha que se da al cerrar el mes (P-3 b). */
export interface NumeracionDelDiario {
  /** Numera las partidas contabilizadas y anuladas del período a continuación de las ya numeradas del ejercicio. */
  numerar(clave: ClaveDePeriodo): Promise<number>;
  /** Quita los números del período (al reabrirlo). */
  quitarNumeros(clave: ClaveDePeriodo): Promise<number>;
}

export interface CuentaSinEnlace {
  cuentaId: string;
  rol: RolDeCuenta;
}

/** Totales del mes para las cifras de la revisión. */
export interface ResumenDelMes {
  partidas: number;
  debeCentavos: number;
  haberCentavos: number;
}

/** Las líneas de un mes, en una cuenta que pide tercero, que no dicen de quién son. */
export interface LineasSinTerceroDeCuenta {
  codigo: string;
  nombre: string;
  lineas: number;
  debeCentavos: number;
  haberCentavos: number;
}

export interface HechosConError {
  hastaElMes: number;
  posteriores: number;
}

/** Lecturas que arman la lista de control del cierre. Corren dentro de la transacción en curso. */
export interface ConsultasDelCierre {
  resumenDelMes(clave: ClaveDePeriodo): Promise<ResumenDelMes>;
  /** Debe − Haber de cada cuenta hasta el fin del período (de todo lo contabilizado hasta él), en centavos. */
  mayorAlCierre(clave: ClaveDePeriodo, cuentaIds: readonly string[]): Promise<Map<string, number>>;
  /** Hechos `pendiente` o `con_error` con fecha del hecho de cualquier fecha hasta el fin del mes (§3.7). */
  hechosSinResolver(fechas: { hasta: string }): Promise<number>;
  /** Hechos `con_error`: los de fecha hasta el fin del mes y, aparte, los de meses posteriores. */
  hechosConError(fechas: { hasta: string }): Promise<HechosConError>;
  /** Eventos contables del registro que aún no tienen hecho. */
  eventosSinHecho(nombres: readonly string[]): Promise<number>;
  /** Los saldos iniciales de bodega vigentes con fecha anterior a esa. */
  saldosDeBodegaAntesDe(fecha: string): Promise<number>;
  /** Partidas en borrador o por aprobar con fecha dentro del mes. */
  partidasSinContabilizar(fechas: { desde: string; hasta: string }): Promise<number>;
  /** Partidas automáticas del mes con el hecho en un ejercicio anterior al de su fecha. */
  registrosTardios(clave: ClaveDePeriodo): Promise<number>;
  /** Los hechos del mes (por la fecha de su partida o, sin ella, por la del hecho) con el aviso de una nota antigua. */
  hechosConAviso(clave: ClaveDePeriodo, aviso: AvisoDelHecho): Promise<number>;
  /**
   * Las cuentas que hoy no tienen ningún enlace pero tienen líneas contabilizadas hasta el período a las que un rol les
   * dio su cuenta: lo que quedó en la cuenta vieja (CT-ORI-m, H6 y H9).
   */
  cuentasSinEnlaceConRol(clave: ClaveDePeriodo): Promise<CuentaSinEnlace[]>;
  /**
   * Reversas contabilizadas del mes que mueven alguna de esas cuentas, o una línea de ajustes de ejercicios anteriores o
   * de IVA por rectificar, aunque su cuenta ya no esté enlazada.
   */
  reversasEnCuentas(clave: ClaveDePeriodo, cuentaIds: readonly string[]): Promise<number>;
  /** Partidas manuales del mes que movieron cuentas de control (marca `es_conciliatoria`). */
  manualesEnCuentasDeControl(clave: ClaveDePeriodo): Promise<number>;
  /** Las líneas contabilizadas del mes sin tercero en cuentas que lo piden, por cuenta (CT-TER-B). */
  lineasSinTercero(clave: ClaveDePeriodo): Promise<LineasSinTerceroDeCuenta[]>;
  /** Lo que el mes pasó al costo de lo hecho contra lo que sus cuentas de gasto tienen. */
  costosDeProduccion(clave: ClaveDePeriodo): Promise<CostosDeProduccionDelMes>;
  /** Debe menos haber de la variación de producción en el ejercicio hasta el período, en centavos. */
  saldoDeLaVariacionDeProduccion(clave: ClaveDePeriodo): Promise<number>;
  /** Lo que traen de ventas, gastos y resultado las partidas de apertura. */
  resultadosDeLaApertura(): Promise<ResultadosDeLaApertura>;
  /** Las correcciones de lo recogido por la apertura con fecha posterior al corte (CT-ORI-h). */
  corregidoDespuesDe(corte: string): Promise<CorregidoDespues[]>;
  /** Lo que a la fecha de corte explica la diferencia entre auxiliares y Mayor (partidas conciliatorias, §3.3). */
  conciliatoriasAlCorte(corte: CorteDeConciliatorias): Promise<Conciliatoria[]>;
}

/** Lo que los demás módulos activos quieren avisar de un mes (`contabilidad.revisar_cierre`). */
export interface AvisosDeLosModulos {
  delMes(
    operador: Operador,
    fechas: { desde: string; hasta: string; fechaDeInicio: string },
  ): Promise<AvisoDeCierreDeModulo[]>;
  delEjercicio(operador: Operador, ejercicio: number, fechaDeInicio: string): Promise<PendienteDelEjercicio[]>;
}

/** Lo que la revisión del cierre necesita saber de las decisiones de la empresa. */
export interface PoliticasDelCierre {
  /** Si anota en el Libro de compras cómo se pagó cada compra. */
  comprasPagadas(operador: Operador): Promise<boolean>;
}

/** Las partidas automáticas de un período, para regenerarlo. */
export interface PartidasAutomaticasDelPeriodo {
  /**
   * Las contabilizadas de tipo automático del período (las reversas primero, de la última a la primera), bloqueadas
   * hasta el fin de la transacción. Las aperturas de los módulos no son automáticas: no se tocan.
   */
  vigentes(clave: ClaveDePeriodo): Promise<Partida[]>;
}
