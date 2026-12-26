import { deCentavosConMiles } from '../../../../core/compartido/dominio/centavos.js';
import type { AvisoDeCierre } from '../../dto/cierre.dto.js';
import type { AjusteDevuelto } from '../../puertos/devoluciones-de-variacion.js';
import type { VariacionDevuelta } from './devolver-la-variacion.js';

type Devuelto = Pick<VariacionDevuelta, 'recalculos' | 'ajustes'> & Partial<Pick<VariacionDevuelta, 'manoDeObra'>>;

/** Lo que el costo del ciclo cambió: lo que volvió a él menos lo que pasó a los ciclos que salieron de él. */
function netoDelCiclo({ recalculos, ajustes }: Devuelto, cicloId: string): number {
  const propios = recalculos.reduce((suma, r) => suma + r.montoCentavos, 0);
  return ajustes.reduce((suma, ajuste) => {
    if (ajuste.tratamiento === 'desde_variacion' && ajuste.cicloNuevoId === cicloId) return suma + ajuste.montoCentavos;
    if (ajuste.tratamiento === 'a_variacion' && ajuste.cicloDeOrigenId === cicloId) return suma - ajuste.montoCentavos;
    return suma;
  }, propios);
}

const POR_INSUMOS = 'cambios en el costo de sus insumos (como fletes, rebajas o compras anotadas tarde)';
const DE_DIVISION = 'volvió de variación de producción agrícola lo que le tocaba por una división';

/** El porqué del cambio, con su puntuación: cambios de insumos (con o sin división) o solo una división. */
function causaDe({ recalculos, ajustes }: Devuelto): string {
  if (recalculos.length === 0) return `: ${DE_DIVISION}`;
  const insumos = ` por ${POR_INSUMOS} que llegaron mientras estaba cerrado`;
  return ajustes.length === 0 ? insumos : `${insumos}, y por lo que le tocaba de una división`;
}

/** Cuando lo que llegó se compensa entre sí o con lo de una división. */
function textoSinCambio({ recalculos }: Devuelto): string {
  if (recalculos.length > 0)
    return 'Llegaron cambios de costo mientras el ciclo estaba cerrado, pero se compensan: su costo no cambió.';
  return 'Se registraron ajustes de división con la variación de producción; el costo de este ciclo no cambió.';
}

/** El texto para quien ve costos: el neto que cambió en el ciclo, sin signo (el sentido lo dice el verbo). */
function textoDelNeto(devuelto: Devuelto, cicloId: string): string {
  const neto = netoDelCiclo(devuelto, cicloId);
  if (neto === 0) return textoSinCambio(devuelto);
  const sentido = neto > 0 ? 'subió' : 'bajó';
  return `El costo de este ciclo ${sentido} Q ${deCentavosConMiles(Math.abs(neto))}${causaDe(devuelto)}.`;
}

function textoSinMontos({ recalculos, ajustes }: Devuelto): string {
  if (recalculos.length === 0)
    return 'Se registraron en este ciclo ajustes de una división que estaban en variación de producción agrícola.';
  const division = ajustes.length === 0 ? '' : ' y ajustes de una división';
  return `Se agregaron a este ciclo cambios en el costo de sus insumos que llegaron mientras estaba cerrado${division}.`;
}

/** Si también se le devolvió a un ciclo que salió de este (estaba abierto y no había recibido su parte). */
function cambioOtroCiclo(ajustes: readonly AjusteDevuelto[], cicloId: string): boolean {
  return ajustes.some((ajuste) => ajuste.tratamiento === 'desde_variacion' && ajuste.cicloNuevoId !== cicloId);
}

/** La mano de obra de planillas que llegó con el ciclo cerrado y que ahora entra a él. */
function avisoDeLaManoDeObra({ manoDeObra = [] }: Devuelto, verCostos: boolean): AvisoDeCierre[] {
  const centavos = manoDeObra.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  if (manoDeObra.length === 0 || centavos === 0) return [];
  const monto = verCostos ? ` (Q ${deCentavosConMiles(Math.abs(centavos))}${centavos < 0 ? ' menos' : ''})` : '';
  const mensaje = `Entró a este ciclo la mano de obra de planillas que llegó mientras estaba cerrado${monto}.`;
  return [{ codigo: 'mano_de_obra_devuelta_al_ciclo', mensaje }];
}

/** El aviso de la reapertura; el monto y lo del otro ciclo solo los lee quien ve costos. Nunca bloquea. */
export function avisoDeLoDevuelto(
  devuelto: Devuelto,
  { cicloId, verCostos }: { cicloId: string; verCostos: boolean },
): AvisoDeCierre[] {
  const { recalculos, ajustes } = devuelto;
  const deLaPlanilla = avisoDeLaManoDeObra(devuelto, verCostos);
  if (recalculos.length + ajustes.length === 0) return deLaPlanilla;
  const otro = cambioOtroCiclo(ajustes, cicloId) ? ' También cambió el costo de otro ciclo que salió de este.' : '';
  const mensaje = verCostos ? `${textoDelNeto(devuelto, cicloId)}${otro}` : textoSinMontos(devuelto);
  return [{ codigo: 'variacion_devuelta_al_ciclo', mensaje }, ...deLaPlanilla];
}
