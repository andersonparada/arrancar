import { deterioroPosible, type BaseDelDeterioro, type DeterioroPosible } from '../../dominio/deterioro-posible.js';
import type { FilaDeReporte } from '../dto/reporte.dto.js';

/** Lo que el reporte aclara siempre sobre el deterioro posible. */
export const LEYENDA_DEL_DETERIORO =
  'Deterioro posible: lo gastado más lo que falta por gastar del presupuesto, contra el valor neto de lo que se espera cosechar del producto principal (sin coproductos). No incluye lo registrado como pérdida: ya se reconoció como gasto. Es un aviso, no una partida contable: Cultivos no ajusta, y fiscalmente la pérdida no es deducible hasta que se realiza.';

const texto = (celda: FilaDeReporte[string] | undefined): string =>
  celda === null || celda === undefined ? '' : String(celda);

/** Lo que la consulta trajo de una fila, en la forma que pide el dominio. */
function baseDe(fila: FilaDeReporte): BaseDelDeterioro {
  const valorNeto = texto(fila.valorNeto);
  const monto = (clave: string): string => texto(fila[clave]) || '0.00';
  return {
    gastado: monto('gastado'),
    perdidas: monto('perdidas'),
    trasladado: monto('trasladado'),
    cerrado: texto(fila.sinCerrar) === 'no',
    presupuestoTotal: monto('presupuestoTotal'),
    presupuestoPosterior: monto('presupuestoPosterior'),
    valorNeto: valorNeto === '' ? null : valorNeto,
  };
}

/** Los códigos de los ciclos que cada nota nombra. */
interface CiclosConNota {
  soloGastado: string[];
  sinValorNeto: string[];
  trasladados: string[];
  cerrados: string[];
  conPerdida: string[];
}

/** Una nota sobre los ciclos dados, o ninguna si no hay. */
const nota = (ciclos: string[], redactar: (lista: string) => string): string[] =>
  ciclos.length > 0 ? [redactar(ciclos.join(', '))] : [];

const notasDe = ({ soloGastado, sinValorNeto, trasladados, cerrados, conPerdida }: CiclosConNota): string[] => [
  LEYENDA_DEL_DETERIORO,
  ...nota(soloGastado, (l) => `Sin presupuesto: solo lo gastado (${l}).`),
  ...nota(
    sinValorNeto,
    (l) => `Sin precio para revisar el valor neto (sin_precio_para_valor_neto), o sin producción esperada: ${l}.`,
  ),
  ...nota(trasladados, (l) => `Ya trasladados a Activos fijos, su deterioro se revisa allí: ${l}.`),
  ...nota(
    cerrados,
    (l) =>
      `Ya cerrados: su deterioro es el que midió el cierre, no una estimación. Véalo en la columna «Deterioro del cierre» de la hoja de costo o en la pestaña «Cierre» del ciclo: ${l}.`,
  ),
  ...nota(
    conPerdida,
    (l) =>
      `Hay pérdidas registradas (${l}): revise que la producción esperada y el presupuesto pendiente ya no cuenten lo perdido.`,
  ),
];

/**
 * Si la fila pide revisar la producción esperada: ciclo sin cerrar y sin traslado neto a Activos fijos (de ese ya no se
 * calcula deterioro aquí), con pérdidas vigentes y con valor neto.
 */
const perdidaPorRevisar = (fila: FilaDeReporte, { trasladado }: DeterioroPosible): boolean =>
  !trasladado && texto(fila.sinCerrar) === 'si' && texto(fila.conPerdidas) === 'si' && texto(fila.valorNeto) !== '';

/** Anota el código del ciclo en las listas de las notas que le tocan. */
function anotar(ciclos: CiclosConNota, codigo: string, resultado: DeterioroPosible): void {
  if (resultado.soloGastado) ciclos.soloGastado.push(codigo);
  if (resultado.sinValorNeto) ciclos.sinValorNeto.push(codigo);
  if (resultado.trasladado) ciclos.trasladados.push(codigo);
  if (resultado.cerrado) ciclos.cerrados.push(codigo);
}

/**
 * Calcula «Deterioro posible» de cada fila con lo que la consulta trajo y arma las notas: la leyenda, los ciclos sin
 * presupuesto, sin valor neto (`sin_precio_para_valor_neto`), trasladados, cerrados y, si se pide, los que tienen pérdidas.
 */
export function conDeterioro(
  filas: FilaDeReporte[],
  avisarTrasPerdida: boolean,
): { filas: FilaDeReporte[]; notas: string[] } {
  const ciclos: CiclosConNota = { soloGastado: [], sinValorNeto: [], trasladados: [], cerrados: [], conPerdida: [] };
  const conMonto = filas.map((fila) => {
    const resultado = deterioroPosible(baseDe(fila));
    const codigo = texto(fila.ciclo);
    anotar(ciclos, codigo, resultado);
    if (avisarTrasPerdida && perdidaPorRevisar(fila, resultado)) ciclos.conPerdida.push(codigo);
    return { ...fila, deterioroPosible: resultado.monto };
  });
  return { filas: conMonto, notas: notasDe(ciclos) };
}
