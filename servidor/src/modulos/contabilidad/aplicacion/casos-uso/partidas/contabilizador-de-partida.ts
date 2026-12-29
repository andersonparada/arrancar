import type { UsoDeCuenta } from '../../../dominio/errores.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import {
  AperturaDeModuloNoSeCambiaAMano,
  CuentaDeControlSinPermiso,
  FechaAnteriorAlInicio,
  PartidaAutomaticaNoSeCambiaAMano,
  PartidaDeCierreNoSeCambiaAMano,
  PartidaInvalida,
} from '../../../dominio/errores-de-partida.js';
import type { Partida, PartidaId } from '../../../dominio/partida.js';
import { periodoDeFecha } from '../../../dominio/periodo.js';
import type { Cuenta } from '../../../dominio/cuenta.js';
import {
  exigirCuentasDeMovimientos,
  revisarLineasEscritas,
  type PermisosDeLineas,
} from '../../../dominio/reglas-de-lineas.js';
import { TIPOS_DEL_CIERRE_ANUAL } from '../../../dominio/tipos-de-partida.js';
import { RECURSO_DE_PARTIDAS, type DependenciasDePartidas } from './dependencias-de-partidas.js';

/** Lo que el contabilizador necesita: el inicio, las cuentas, los períodos, el correlativo y las partidas. */
export type DependenciasDelContabilizador = Pick<
  DependenciasDePartidas,
  'inicios' | 'cuentas' | 'periodos' | 'correlativos' | 'partidas'
>;

/** Las partidas de cierre y de traslado no se tocan a mano. @throws PartidaDeCierreNoSeCambiaAMano */
export function exigirQueNoSeaDeCierre(partida: Partida): void {
  const { tipo } = partida.instantanea();
  if ((TIPOS_DEL_CIERRE_ANUAL as readonly string[]).includes(tipo)) throw new PartidaDeCierreNoSeCambiaAMano();
}

/** Carga la partida bloqueándola contra cambios al mismo tiempo. @throws RecursoNoEncontrado */
export async function cargarPartidaParaCambiar(
  { partidas }: Pick<DependenciasDePartidas, 'partidas'>,
  partidaId: string,
): Promise<Partida> {
  const partida = await partidas.buscarParaCambiar(Identificador.desde(partidaId) as PartidaId);
  if (!partida) throw new RecursoNoEncontrado('La partida');
  return partida;
}

/** A mano solo se reversa o se escribe; lo automático lo pide el sistema. */
function usoDe(partida: Partida): UsoDeCuenta {
  const { tipo, reversaDeId } = partida.instantanea();
  if (tipo === 'automatica') return 'automatica';
  return reversaDeId ? 'reversa_manual' : 'escrita';
}

/**
 * Hace efectiva una partida: revisa que sus cuentas sigan recibiendo movimientos, deja su período abierto y
 * bloqueado, le da el siguiente número del año de su fecha y la guarda contabilizada. Lo comparten contabilizar,
 * aprobar y reversar. La base lo vuelve a revisar con el disparador `partida_al_contabilizar`.
 */
export class ContabilizadorDePartida {
  constructor(private readonly dependencias: DependenciasDelContabilizador) {}

  /**
   * Toma el candado de contabilizar de la empresa. Va lo primero del caso de uso, antes de leer el inicio, los
   * períodos o el correlativo: es el mismo orden del reproceso y evita que dos transacciones se esperen en cruz.
   */
  bloquear(): Promise<void> {
    return this.dependencias.inicios.bloquearContabilizacion();
  }

  /** Revisa lo que se puede revisar antes de gastar un número (cuentas de detalle y activas, cuadre y período). */
  revisar(partida: Partida): Promise<void> {
    return this.revisarVarias([partida]);
  }

  /** `revisar` de muchas partidas: las cuentas se leen una vez y cada período se bloquea una vez. */
  async revisarVarias(lista: readonly Partida[]): Promise<void> {
    if (lista.length === 0) return;
    const cuentas = await this.cuentasDe(...lista);
    const periodos = new Map<string, Partida>();
    for (const partida of lista) {
      exigirCuentasDeMovimientos(partida.lineas, cuentas, usoDe(partida));
      const { ejercicio, mes } = partida.instantanea();
      periodos.set(`${ejercicio}-${mes}`, partida);
    }
    for (const partida of periodos.values()) await this.exigirPeriodoAbierto(partida);
  }

  /**
   * Lo mismo que `revisar`, pero con las reglas de una partida escrita a mano contra el estado actual de las cuentas:
   * auxiliares que piden, cuentas de control solo con permiso. Recalcula si la partida es conciliatoria.
   * @throws LineaSinAuxiliar, CuentaDeControlSinPermiso y los de `revisar`.
   */
  async revisarEscrita(partida: Partida, permisos: PermisosDeLineas): Promise<void> {
    await this.revisarContraElInicio(partida);
    const cuentas = await this.cuentasDe(partida);
    partida.ponerConciliatoria(revisarLineasEscritas(partida.lineas, cuentas, permisos));
    await this.exigirPeriodoAbierto(partida);
  }

  /**
   * Antes de anular o reversar a mano: una automática no se toca desde aquí, y mover una cuenta de control (con el
   * estado actual de las cuentas) pide el mismo permiso que escribir la partida.
   * @throws PartidaAutomaticaNoSeCambiaAMano, AperturaDeModuloNoSeCambiaAMano, CuentaDeControlSinPermiso
   */
  async exigirPermisoParaCambiar(partida: Partida, permisos: PermisosDeLineas): Promise<void> {
    const { tipo, origenModulo } = partida.instantanea();
    if (tipo === 'automatica') throw new PartidaAutomaticaNoSeCambiaAMano();
    if (tipo === 'apertura' && origenModulo !== null) throw new AperturaDeModuloNoSeCambiaAMano();
    if (permisos.enCuentasDeControl) return;
    const cuentas = await this.cuentasDe(partida);
    const control = [...cuentas.values()].find((cuenta) => cuenta.instantanea().esDeControl);
    if (control) throw new CuentaDeControlSinPermiso(control.codigo);
  }

  /** Lee el inicio con bloqueo compartido (no cambia mientras se contabiliza) y revisa la fecha contra él. */
  private async revisarContraElInicio(partida: Partida): Promise<void> {
    const inicio = await this.dependencias.inicios.obtener('compartido');
    if (!inicio) throw new ContabilidadSinIniciar();
    if (partida.fecha < inicio.fecha) throw new FechaAnteriorAlInicio(inicio.fecha);
    if (partida.instantanea().tipo === 'apertura' && partida.fecha !== inicio.fecha) {
      throw new PartidaInvalida('La partida de apertura lleva la fecha de inicio de la contabilidad.');
    }
  }

  private async cuentasDe(...lista: Partida[]): Promise<Map<string, Cuenta>> {
    for (const partida of lista) partida.exigirCuadrada();
    const ids = [...new Set(lista.flatMap(({ lineas }) => lineas.map(({ cuentaId }) => cuentaId)))];
    const encontradas = await this.dependencias.cuentas.buscarVarias(ids);
    return new Map(encontradas.map((cuenta) => [cuenta.id.valor, cuenta]));
  }

  private async exigirPeriodoAbierto(partida: Partida): Promise<void> {
    const periodo = await this.dependencias.periodos.bloquearParaEscribir(
      periodoDeFecha(partida.fecha, partida.mes === 13),
    );
    periodo.exigirAbierto();
  }

  /** Le da el siguiente número del año de su fecha y la guarda contabilizada (la partida ya debe existir). */
  async hacerEfectiva(partida: Partida): Promise<void> {
    const { correlativos, partidas } = this.dependencias;
    partida.contabilizar(await correlativos.siguiente(RECURSO_DE_PARTIDAS, partida.fecha));
    await partidas.guardar(partida);
  }

  /**
   * `hacerEfectiva` de muchas partidas ya agregadas: los números de cada año se toman en bloque, sin huecos y en el
   * orden en que van.
   */
  async hacerEfectivas(lista: readonly Partida[]): Promise<void> {
    const porAnio = new Map<string, Partida[]>();
    for (const partida of lista) {
      const anio = partida.fecha.slice(0, 4);
      porAnio.set(anio, [...(porAnio.get(anio) ?? []), partida]);
    }
    const { correlativos, partidas } = this.dependencias;
    for (const grupo of porAnio.values()) {
      const primero = await correlativos.reservar(RECURSO_DE_PARTIDAS, grupo[0]!.fecha, grupo.length);
      grupo.forEach((partida, i) => partida.contabilizar({ numero: primero.numero + i, anio: primero.anio }));
      await partidas.guardarContabilizadas(grupo);
    }
  }

  /** @throws PartidaDescuadrada, PeriodoContableCerrado, PeriodoDefinitivo y errores de cuenta. */
  async contabilizar(partida: Partida, permisos: PermisosDeLineas): Promise<void> {
    await this.revisarEscrita(partida, permisos);
    await this.hacerEfectiva(partida);
  }
}
