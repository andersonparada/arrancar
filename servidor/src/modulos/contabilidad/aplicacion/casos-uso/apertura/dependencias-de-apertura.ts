import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aperturaDeModulo, diaAnterior, type AperturaDeModulo } from '../../../dominio/apertura.js';
import type { DependenciasDeHechos } from '../hechos/dependencias-de-hechos.js';
import type { AnulacionesResueltas } from '../../puertos/anulaciones-resueltas.js';
import type { PeriodosDelCierre } from '../../puertos/puertos-de-cierre.js';
import type {
  ConsultasDeApertura,
  ModulosApagados,
  SaldosDeLosModulos,
  SaldosDeUnModulo,
} from '../../puertos/puertos-de-apertura.js';

/** Lo que usan los casos de uso de la apertura: lo de las partidas y los hechos, más los saldos y las lecturas propias. */
export interface DependenciasDeApertura extends Pick<
  DependenciasDeHechos,
  | 'unidadDeTrabajo'
  | 'auditoria'
  | 'correlativos'
  | 'partidas'
  | 'consultas'
  | 'periodos'
  | 'cuentas'
  | 'inicios'
  | 'hechos'
  | 'enlaces'
  | 'pendientes'
> {
  saldos: SaldosDeLosModulos;
  apertura: ConsultasDeApertura;
  periodosDelCierre: Pick<PeriodosDelCierre, 'listar'>;
  modulosApagados: ModulosApagados;
  /** Lo que se marcó como resuelto a mano y la apertura nueva puede repetir. */
  resueltas: AnulacionesResueltas;
  /** Vuelve a contabilizar las salidas de la puente que un rearme dejó pendientes (`ReprocesarClasificaciones`). */
  clasificaciones: { ejecutar(operador: Operador): Promise<void> };
}

/**
 * Lo que dicen los módulos activos que había el día anterior al inicio contable (§3.6): una apertura por módulo con
 * saldos distintos de cero o con pendientes que avisar (sin saldos, con `lineas` vacías), en el orden en que respondieron.
 */
export async function aperturasDeLosModulos(
  dependencias: Pick<DependenciasDeApertura, 'saldos'>,
  datos: { operador: Operador; fechaDeInicio: string },
): Promise<AperturaDeModulo[]> {
  return aperturasDe(await saldosAlCorteDeApertura(dependencias, datos));
}

/** Lo que responde cada módulo, tenga saldos o no: quién informó queda en el inicio al armar (CT-ORI-h). */
export function saldosAlCorteDeApertura(
  { saldos }: Pick<DependenciasDeApertura, 'saldos'>,
  { operador, fechaDeInicio }: { operador: Operador; fechaDeInicio: string },
): Promise<SaldosDeUnModulo[]> {
  return saldos.preguntar(operador, { fecha: diaAnterior(fechaDeInicio), proposito: 'apertura' });
}

export const aperturasDe = (respuestas: readonly SaldosDeUnModulo[]): AperturaDeModulo[] =>
  respuestas.flatMap(({ modulo, saldos }) => aperturaDeModulo(modulo, saldos) ?? []);
