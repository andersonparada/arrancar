import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AvisoDeCierre } from '../../dto/cierre.dto.js';
import type { AjusteDevuelto } from '../../puertos/devoluciones-de-variacion.js';
import type { VariacionDevuelta } from './devolver-la-variacion.js';

type Devuelto = Pick<VariacionDevuelta, 'recalculos' | 'ajustes'>;

/** Lo que el costo del ciclo cambió: lo que volvió a él menos lo que pasó a los ciclos que salieron de él. */
function netoDelCiclo({ recalculos, ajustes }: Devuelto, cicloId: string): number {
  const propios = recalculos.reduce((suma, r) => suma + r.montoCentavos, 0);
  return ajustes.reduce((suma, ajuste) => {
    if (ajuste.tratamiento === 'desde_variacion' && ajuste.cicloNuevoId === cicloId) return suma + ajuste.montoCentavos;
    if (ajuste.tratamiento === 'a_variacion' && ajuste.cicloDeOrigenId === cicloId) return suma - ajuste.montoCentavos;
    return suma;
  }, propios);
}

function causaDe({ recalculos, ajustes }: Devuelto): string {
  if (recalculos.length === 0) return 'lo que le tocaba por una división';
  const propio = 'lo que llegó mientras estaba cerrado';
  return ajustes.length === 0 ? propio : `${propio} y lo que le tocaba por una división`;
}

/** El texto para quien ve costos: el neto que cambió en el ciclo, sin signo (el sentido lo dice el verbo). */
function textoDelNeto(devuelto: Devuelto, cicloId: string): string {
  const neto = netoDelCiclo(devuelto, cicloId);
  if (neto === 0) {
    const que = devuelto.recalculos.length > 0 ? 'movimientos' : 'ajustes de división';
    return `Se registraron ${que} con la variación de producción; el costo de este ciclo no cambió.`;
  }
  const sentido = neto > 0 ? 'subió' : 'bajó';
  return `El costo de este ciclo ${sentido} Q ${deCentavos(Math.abs(neto))}: volvió de variación de producción agrícola ${causaDe(devuelto)}.`;
}

function textoSinMontos({ recalculos, ajustes }: Devuelto): string {
  const deDivision = 'ajustes de una división';
  const propios = 'recálculos de insumos';
  const que = recalculos.length === 0 ? deDivision : ajustes.length === 0 ? propios : `${propios} y ${deDivision}`;
  return `Se registraron en este ciclo ${que} que estaban en variación de producción agrícola.`;
}

/** Si también se le devolvió a un ciclo que salió de este (estaba abierto y no había recibido su parte). */
function cambioOtroCiclo(ajustes: readonly AjusteDevuelto[], cicloId: string): boolean {
  return ajustes.some((ajuste) => ajuste.tratamiento === 'desde_variacion' && ajuste.cicloNuevoId !== cicloId);
}

/** El aviso de la reapertura; el monto y lo del otro ciclo solo los lee quien ve costos. Nunca bloquea. */
export function avisoDeLoDevuelto(
  devuelto: Devuelto,
  { cicloId, verCostos }: { cicloId: string; verCostos: boolean },
): AvisoDeCierre[] {
  const { recalculos, ajustes } = devuelto;
  if (recalculos.length + ajustes.length === 0) return [];
  const otro = cambioOtroCiclo(ajustes, cicloId) ? ' También cambió el costo de otro ciclo que salió de este.' : '';
  const mensaje = verCostos ? `${textoDelNeto(devuelto, cicloId)}${otro}` : textoSinMontos(devuelto);
  return [{ codigo: 'variacion_devuelta_al_ciclo', mensaje }];
}
