import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AperturaDeModuloApagado } from '../../../dominio/errores.js';
import type { Partida } from '../../../dominio/partida.js';
import type { RegistradaTarde } from '../../puertos/puertos-de-apertura.js';
import type { DependenciasDeApertura } from './dependencias-de-apertura.js';

/** Lo que cancelar anularía: las aperturas de los módulos y lo registrado tarde. */
interface PorCancelar {
  vigentes: readonly Partida[];
  tardias: readonly Pick<RegistradaTarde, 'moduloQueInforma'>[];
}

/** @throws AperturaDeModuloApagado si está apagado un módulo cuyo saldo está en la apertura: al armar otra vez no respondería. */
export async function exigirModulosActivos(
  { modulosApagados }: Pick<DependenciasDeApertura, 'modulosApagados'>,
  operador: Operador,
  { vigentes, tardias }: PorCancelar,
): Promise<void> {
  const claves = new Set([
    ...vigentes.map((partida) => partida.instantanea().origenModulo),
    ...tardias.map(({ moduloQueInforma }) => moduloQueInforma),
  ]);
  const apagados = await modulosApagados.de(operador);
  const nombres = [...apagados].filter(([clave]) => claves.has(clave)).map(([, nombre]) => nombre);
  if (nombres.length > 0) throw new AperturaDeModuloApagado(nombres);
}

/** Los módulos apagados cuya apertura se canceló: sus saldos no entrarán al armar otra vez. */
export async function aperturasQueNoSeArmaran(
  { modulosApagados, apertura }: Pick<DependenciasDeApertura, 'modulosApagados' | 'apertura'>,
  operador: Operador,
): Promise<Array<{ modulo: string; nombreDelModulo: string }>> {
  const apagados = await modulosApagados.de(operador);
  const claves = await apertura.modulosConLaAperturaCancelada([...apagados.keys()]);
  return claves.map((modulo) => ({ modulo, nombreDelModulo: apagados.get(modulo)! }));
}
