import { avisoDeDescuentos } from './avisos-de-descuentos-por-rotulo.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { esAlimentosVigentes, fechaDeLaOrden } from './orden-de-embargos.js';
import type { AvisoDeRecibo, LineaCalculada } from './salida.js';
import { esEmbargo } from '../datos-de-descuento.js';

interface Calculado {
  descuento: DescuentoDeCalculo;
  linea: LineaCalculada;
}

const quedaCorto = (grupo: readonly Calculado[]): boolean =>
  grupo.length > 1 && grupo.some(({ linea }) => linea.pendienteNoDescontado > 0);

/** Dos órdenes de la misma clase recibidas el mismo día, donde el orden decide cuánto le toca a cada una. */
function hayEmpateEnDisputa(calculados: readonly Calculado[]): boolean {
  const porTurno = new Map<string, Calculado[]>();
  for (const calculado of calculados) {
    const { descuento } = calculado;
    const turno = `${esAlimentosVigentes(descuento)} ${fechaDeLaOrden(descuento)}`;
    porTurno.set(turno, [...(porTurno.get(turno) ?? []), calculado]);
  }
  return [...porTurno.values()].some((grupo) => quedaCorto(grupo) && grupo.some(({ linea }) => linea.monto > 0));
}

/**
 * Los avisos de lo que la empresa no puede decidir sola (PL-ORD): órdenes del mismo día que no caben completas (se
 * retiene con un orden provisional) y varias órdenes de alimentos sin cabida (el reparto es del juez, Código Civil art.
 * 285). Lo fijado a mano ya lo decidió una persona y no cuenta. No impiden aprobar.
 */
export function avisosDeEmbargosEnDisputa(
  descuentos: readonly DescuentoDeCalculo[],
  lineas: readonly LineaCalculada[],
): AvisoDeRecibo[] {
  const calculados = lineas.flatMap((linea): Calculado[] => {
    const descuento = descuentos.find(({ id }) => id === linea.descuentoProgramadoId);
    const calculada = descuento !== undefined && esEmbargo(descuento.clase) && linea.origen !== 'ajuste_manual';
    return calculada ? [{ descuento, linea }] : [];
  });
  const alimentos = calculados.filter(({ descuento }) => esAlimentosVigentes(descuento));
  return [
    ...(hayEmpateEnDisputa(calculados) ? [avisoDeDescuentos('embargos_del_mismo_dia')] : []),
    ...(quedaCorto(alimentos) ? [avisoDeDescuentos('alimentos_sin_cabida')] : []),
  ];
}
