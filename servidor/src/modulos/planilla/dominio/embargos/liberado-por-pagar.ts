/**
 * Lo que de cada liberación autorizada se puede entregar hoy (`docs/modulos/diseno-planilla.md` §43.16, paso 6b). Entre
 * autorizar y pagar pudo llegar una orden que su resolución no nombra, así que se vuelve a medir como al pedirla.
 */
import { loLiberable } from './lo-liberable.js';
import type { LineaRetenida, PorPagarDeUnaLiberacion, RetencionesDeUnaPersona } from './retencion.js';

/** La línea como antes de autorizar lo que todavía no se ha pagado. */
const sinLoPendiente = (linea: LineaRetenida): LineaRetenida => ({
  ...linea,
  liberable: 0,
  liberaciones: linea.liberaciones.map(({ monto, nombradas, porPagar }) => ({
    nombradas,
    monto: monto - (porPagar?.monto ?? 0),
  })),
});

const conLaLinea = (persona: RetencionesDeUnaPersona, linea: LineaRetenida): RetencionesDeUnaPersona => ({
  ...persona,
  lineas: persona.lineas.map((otra) => (otra.lineaId === linea.lineaId ? linea : otra)),
});

/** Las liberaciones de una línea, una tras otra en el orden en que se autorizaron. */
function deLaLinea(
  persona: RetencionesDeUnaPersona,
  linea: LineaRetenida,
  { siempre }: { siempre: boolean },
): PorPagarDeUnaLiberacion[] {
  let medida = sinLoPendiente(linea);
  return linea.liberaciones.flatMap(({ nombradas, porPagar }) => {
    if (porPagar === undefined) return [];
    const pedido = { lineaId: linea.lineaId, nombradas, siempre };
    const monto = Math.min(porPagar.monto, loLiberable(conLaLinea(persona, medida), pedido)!.maximo);
    const liberaciones = [...medida.liberaciones, { nombradas, monto }];
    medida = { ...medida, liberable: medida.liberable + monto, liberaciones };
    return monto > 0 ? [{ ...porPagar, monto }] : [];
  });
}

const comoPagada = (linea: LineaRetenida, porPagar: readonly PorPagarDeUnaLiberacion[]): LineaRetenida => ({
  ...sinLoPendiente(linea),
  pagadoLiberado: linea.pagadoLiberado + porPagar.reduce((suma, { monto }) => suma + monto, 0),
});

/**
 * De cada línea, desde el período más reciente. Cada una se mide como si las anteriores ya se hubieran pagado: así los
 * atrasos con cifra que pasan de una a otra no salen aunque las dos vayan en el mismo pago.
 */
export function liberadoPorPagar(
  persona: RetencionesDeUnaPersona,
  reglas: { siempre: boolean },
): Map<string, PorPagarDeUnaLiberacion[]> {
  const conAutorizado = persona.lineas
    .filter((linea) => linea.liberaciones.some(({ porPagar }) => porPagar !== undefined))
    .sort((a, b) => b.periodoHasta.localeCompare(a.periodoHasta) || a.lineaId.localeCompare(b.lineaId));
  const resultado = new Map<string, PorPagarDeUnaLiberacion[]>();
  let medida = persona;
  for (const { lineaId } of conAutorizado) {
    const linea = medida.lineas.find((otra) => otra.lineaId === lineaId)!;
    const porPagar = deLaLinea(medida, linea, reglas);
    resultado.set(lineaId, porPagar);
    medida = conLaLinea(medida, comoPagada(linea, porPagar));
  }
  return resultado;
}
