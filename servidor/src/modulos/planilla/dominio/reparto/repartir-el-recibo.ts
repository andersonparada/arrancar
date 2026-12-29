import { resumirCostos, type CostoDeRecibo } from '../reparto-de-costo.js';
import { destinoDeLaPersona, destinoDeLaTarjeta } from './destinos.js';
import { repartirLasLineas } from './repartir-las-lineas.js';
import {
  DE_LA_PERSONA,
  DE_VENTAS,
  type ParteDeLinea,
  type ReciboPorRepartir,
  type TrabajoDeLaPersona,
} from './tipos.js';
import { TrabajoOrdenado } from './trabajo-ordenado.js';

export interface RepartoDelRecibo {
  /** Las partes de cada línea, en el mismo orden que las líneas del recibo. */
  partesPorLinea: ParteDeLinea[][];
  /** El resumen que guarda `costos_de_recibo`: una fila por tarjeta y la de la persona. */
  costos: CostoDeRecibo[];
}

/** Quien ya es de ventas tiene una sola parte: la suya y la de su comisión son el mismo destino. */
function unirLasIguales(partes: ParteDeLinea[]): ParteDeLinea[] {
  const unidas = new Map<string, ParteDeLinea>();
  for (const parte of partes) {
    const clave = `${parte.tarjetaId}|${parte.destino}`;
    unidas.set(clave, { ...parte, monto: parte.monto + (unidas.get(clave)?.monto ?? 0) });
  }
  return [...unidas.values()];
}

/** Las partes de cada línea con su destino: el de su tarjeta o el de la persona. Una línea en cero queda en la persona. */
function partesDeLasLineas(
  recibo: ReciboPorRepartir,
  { trabajo, conCultivos }: { trabajo: TrabajoOrdenado; conCultivos: boolean },
): ParteDeLinea[][] {
  const bolsas = repartirLasLineas(recibo, trabajo);
  const tarjetas = new Map(trabajo.renglones.map(({ tarjeta }) => [tarjeta.tarjetaId, tarjeta]));
  const donde = { persona: recibo.persona, conCultivos };
  const parteDe = ([clave, monto]: [string, number]): ParteDeLinea => {
    const tarjeta = tarjetas.get(clave);
    const persona = clave === DE_VENTAS ? { ...recibo.persona, destino: 'ventas' as const } : recibo.persona;
    return { ...(tarjeta ? destinoDeLaTarjeta(tarjeta, donde) : destinoDeLaPersona(persona)), monto };
  };
  return recibo.lineas.map((linea) => {
    const conAlgo = [...bolsas.get(linea)!].filter(([, monto]) => monto > 0);
    return unirLasIguales((conAlgo.length > 0 ? conAlgo : [[DE_LA_PERSONA, 0] as [string, number]]).map(parteDe));
  });
}

/** Reparte el recibo entre las tarjetas del día y el destino de la persona; sin días de cuadrilla, todo va a la persona. */
export function repartirElRecibo(
  recibo: ReciboPorRepartir,
  { trabajo, conCultivos }: { trabajo: TrabajoDeLaPersona; conCultivos: boolean },
): RepartoDelRecibo {
  const ordenado = new TrabajoOrdenado(trabajo);
  const partesPorLinea = partesDeLasLineas(recibo, { trabajo: ordenado, conCultivos });
  const jornales = new Map(ordenado.renglones.map(({ tarjeta, parte }) => [tarjeta.tarjetaId, parte / 10_000]));
  const persona = destinoDeLaPersona(recibo.persona);
  return { partesPorLinea, costos: resumirCostos(recibo.lineas, { partesPorLinea, persona, jornales }) };
}
