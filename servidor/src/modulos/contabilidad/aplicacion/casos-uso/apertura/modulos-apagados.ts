import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AperturaDeModuloApagado } from '../../../dominio/errores.js';
import {
  avisoDeAperturaCancelada,
  avisoDeCompraTardia,
  avisoDeRegistrosTardios,
  type AntesDe,
} from '../../avisos-de-modulos-apagados.js';
import { montosEnLasPuentes } from './montos-en-las-puentes.js';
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

/** Lo que no entrará al armar otra vez porque su módulo está apagado; `aviso` sigue al nombre del módulo. */
export interface PerdidaDeModulo {
  modulo: string;
  nombreDelModulo: string;
  codigo: 'apertura_de_modulo_apagado' | 'compra_tardia_de_modulo_apagado';
  aviso: string;
}

/**
 * Los módulos apagados cuya apertura se canceló y, con `conTardias` (la apertura está por armar), los que solo tenían
 * registros tardíos y las compras tardías con líneas de activo fijo o de inventario de un módulo apagado. Solo avisa.
 */
export async function perdidasDeModulosApagados(
  dependencias: Pick<DependenciasDeApertura, 'modulosApagados' | 'apertura'>,
  operador: Operador,
  { antesDe, conTardias }: { antesDe: AntesDe; conTardias: boolean },
): Promise<PerdidaDeModulo[]> {
  const canceladas = (await aperturasQueNoSeArmaran(dependencias, operador)).map((modulo) => ({
    ...modulo,
    codigo: 'apertura_de_modulo_apagado' as const,
    aviso: avisoDeAperturaCancelada(antesDe),
  }));
  if (!conTardias) return canceladas;
  return [...canceladas, ...(await perdidasTardias(dependencias, operador, { antesDe, canceladas }))];
}

async function perdidasTardias(
  { modulosApagados, apertura }: Pick<DependenciasDeApertura, 'modulosApagados' | 'apertura'>,
  operador: Operador,
  { antesDe, canceladas }: { antesDe: AntesDe; canceladas: readonly { modulo: string }[] },
): Promise<PerdidaDeModulo[]> {
  const apagados = await modulosApagados.de(operador);
  if (apagados.size === 0) return [];
  const tardias = await apertura.tardiasAnuladas();
  const conSaldo = new Set(tardias.map(({ moduloQueInforma }) => moduloQueInforma));
  const yaNombrados = new Set(canceladas.map(({ modulo }) => modulo));
  const montos = montosEnLasPuentes(tardias.flatMap(({ compra }) => compra ?? []));
  return [...apagados].flatMap(([modulo, nombreDelModulo]) => {
    const suyas: PerdidaDeModulo[] = [];
    const de = { modulo, nombreDelModulo };
    if (conSaldo.has(modulo) && !yaNombrados.has(modulo))
      suyas.push({ ...de, codigo: 'apertura_de_modulo_apagado', aviso: avisoDeRegistrosTardios(antesDe) });
    const monto = montos.get(modulo);
    if (monto)
      suyas.push({ ...de, codigo: 'compra_tardia_de_modulo_apagado', aviso: avisoDeCompraTardia(monto, antesDe) });
    return suyas;
  });
}
