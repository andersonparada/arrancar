import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { seTraslapan, type RangoDeFechas } from '../dominio/area-disponible.js';
import { AreaSembradaEntreDivisiones, AreaSembradaMayorQueUtil } from '../dominio/errores-de-ciclos.js';
import { centesimasATexto } from '../dominio/superficie.js';
import { areaQueNoCabe, type NodoDeRama, type TierraSembrada } from '../dominio/tierra-sembrada.js';
import type { ConversorDeSuperficies } from './conversor-de-superficies.js';

/** La siembra que se comprueba: sus fechas, sus parcelas y el ciclo que la tiene, si ya estaba guardado. */
export interface SiembraPorComprobar {
  cicloId: string | null;
  rango: RangoDeFechas;
  parcelas: ReadonlyArray<{ parcelaId: string; areaCentesimas: number }>;
}

interface Exceso {
  nodo: NodoDeRama;
  utilCentesimas: number;
  ocupadaCentesimas: number;
  /** Si en la suma entra alguna división del nodo. */
  entreDivisiones: boolean;
}

/** El primer nodo, de la parcela hacia arriba, donde la siembra no cabe. Un ancestro sin medir no limita. */
function primerExceso(tierra: TierraSembrada, siembra: SiembraPorComprobar, parcelaId: string): Exceso | null {
  for (const nodo of tierra.conAncestros(parcelaId)) {
    const { utilCentesimas } = nodo;
    if (utilCentesimas === null) continue;
    const pedidas = siembra.parcelas.filter((parcela) => tierra.esDe(nodo.parcelaId, parcela.parcelaId));
    const ocupaciones = tierra.ocupacionDe(nodo.parcelaId);
    const ocupadaCentesimas = areaQueNoCabe({
      ...{ cicloId: siembra.cicloId, rango: siembra.rango, utilCentesimas, ocupaciones },
      pedidaCentesimas: pedidas.reduce((suma, parcela) => suma + parcela.areaCentesimas, 0),
      conDivisiones: tierra.tieneDivisiones(nodo.parcelaId),
    });
    if (ocupadaCentesimas === null) continue;
    const ajenas = ocupaciones.filter((o) => o.cicloId !== siembra.cicloId && !o.asociado);
    const sumadas = [...pedidas, ...ajenas.filter((o) => seTraslapan(o, siembra.rango))];
    const entreDivisiones = sumadas.some((parte) => parte.parcelaId !== nodo.parcelaId);
    return { nodo, utilCentesimas, ocupadaCentesimas, entreDivisiones };
  }
  return null;
}

/**
 * El terreno y sus divisiones comparten la superficie: lo sembrado en la parcela y en cada ancestro suyo, con todo lo
 * que está debajo, no pasa de su superficie útil (`diseno-centros-de-costo.md` §4.2).
 * @throws AreaSembradaMayorQueUtil o AreaSembradaEntreDivisiones si no cabe.
 */
export async function exigirQueQuepaEnLaRama(
  superficies: Pick<ConversorDeSuperficies, 'paraMostrar'>,
  operador: Operador,
  pedido: { tierra: TierraSembrada; siembra: SiembraPorComprobar; parcelaId: string },
): Promise<void> {
  const exceso = primerExceso(pedido.tierra, pedido.siembra, pedido.parcelaId);
  if (!exceso) return;
  const { nodo, utilCentesimas, ocupadaCentesimas } = exceso;
  const detalles = { utilM2: centesimasATexto(utilCentesimas), ocupadaM2: centesimasATexto(ocupadaCentesimas) };
  if (!exceso.entreDivisiones) throw new AreaSembradaMayorQueUtil(nodo.codigo, detalles, { parcelaId: nodo.parcelaId });
  const [ocupada, util] = await Promise.all([
    superficies.paraMostrar(operador, ocupadaCentesimas),
    superficies.paraMostrar(operador, utilCentesimas),
  ]);
  const mensaje = `Con esta siembra, ${nodo.nombre} tendría ${ocupada} sembradas entre todas sus divisiones, y solo mide ${util}.`;
  throw new AreaSembradaEntreDivisiones(nodo.codigo, detalles, { parcelaId: nodo.parcelaId, mensaje });
}
