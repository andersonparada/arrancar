import { DivisionInvalida } from './errores-de-divisiones.js';
import { hayParcelasRepetidas, type ParcelaDeCiclo } from './parcelas-de-siembra.js';

/** Cómo quedan las parcelas al dividir un ciclo, con las áreas que fijan la proporción del costo. */
export interface ParcelasDeLaDivision {
  /** Lo que conserva el ciclo de origen. */
  quedan: ParcelaDeCiclo[];
  /** Lo que recibe el ciclo nuevo (con el factor de ocupación del origen). */
  nuevas: ParcelaDeCiclo[];
  trasladadaCentesimas: number;
  delOrigenCentesimas: number;
}

const sumar = (parcelas: readonly ParcelaDeCiclo[]): number =>
  parcelas.reduce((total, parcela) => total + parcela.areaSembradaCentesimas, 0);

/** Una parcela con menos área: lo que se escribió ya no describe el área que queda. */
const conArea = (parcela: ParcelaDeCiclo, centesimas: number): ParcelaDeCiclo => ({
  ...parcela,
  areaSembradaCentesimas: centesimas,
  cantidadOriginal: null,
  unidadOriginal: null,
  varasPorLadoDeCuerda: null,
});

function exigirPedido(pasan: readonly ParcelaDeCiclo[]): void {
  if (pasan.length === 0) throw new DivisionInvalida('Elija al menos una parcela para el ciclo nuevo.');
  if (hayParcelasRepetidas(pasan)) throw new DivisionInvalida('Una parcela no puede repetirse en la división.');
  if (pasan.some((parcela) => parcela.areaSembradaCentesimas <= 0))
    throw new DivisionInvalida('El área que pasa de cada parcela debe ser mayor que cero.');
}

function pasaDe(origen: readonly ParcelaDeCiclo[], pedida: ParcelaDeCiclo): ParcelaDeCiclo {
  const deOrigen = origen.find((parcela) => parcela.parcelaId === pedida.parcelaId);
  if (!deOrigen) throw new DivisionInvalida('Una parcela elegida no es del ciclo de origen.');
  if (pedida.areaSembradaCentesimas > deOrigen.areaSembradaCentesimas)
    throw new DivisionInvalida('El área que pasa de una parcela no puede ser mayor que la del ciclo de origen.');
  return { ...pedida, factorDeOcupacion: deOrigen.factorDeOcupacion };
}

/**
 * Reparte las parcelas del origen entre el origen y el ciclo nuevo.
 * @throws DivisionInvalida si el pedido no es de parcelas del origen, o el área que pasa no es mayor que cero y menor
 *   que la del origen.
 */
export function dividirParcelas(origen: readonly ParcelaDeCiclo[], pedidas: readonly ParcelaDeCiclo[]) {
  exigirPedido(pedidas);
  const nuevas = pedidas.map((pedida) => pasaDe(origen, pedida));
  const trasladadaCentesimas = sumar(nuevas);
  const delOrigenCentesimas = sumar(origen);
  if (trasladadaCentesimas >= delOrigenCentesimas)
    throw new DivisionInvalida('El área que pasa debe ser menor que la del ciclo de origen: el origen conserva parte.');
  const quedan = origen.flatMap((parcela): ParcelaDeCiclo[] => {
    const pasa = nuevas.find((nueva) => nueva.parcelaId === parcela.parcelaId);
    if (!pasa) return [parcela];
    const resto = parcela.areaSembradaCentesimas - pasa.areaSembradaCentesimas;
    return resto === 0 ? [] : [conArea(parcela, resto)];
  });
  return { quedan, nuevas, trasladadaCentesimas, delOrigenCentesimas } satisfies ParcelasDeLaDivision;
}

/** Devuelve al origen las parcelas del ciclo nuevo: suma el área de las que ya tiene y agrega las que no. */
export function devolverParcelas(
  origen: readonly ParcelaDeCiclo[],
  deVuelta: readonly ParcelaDeCiclo[],
): ParcelaDeCiclo[] {
  const devueltas = new Map(deVuelta.map((parcela) => [parcela.parcelaId, parcela]));
  const resultado = origen.map((parcela) => {
    const vuelve = devueltas.get(parcela.parcelaId);
    devueltas.delete(parcela.parcelaId);
    return vuelve ? conArea(parcela, parcela.areaSembradaCentesimas + vuelve.areaSembradaCentesimas) : parcela;
  });
  return [...resultado, ...devueltas.values()];
}
