import type { DivisionDeCiclo } from '../../../dominio/division-de-ciclo.js';
import type { AuxiliarDeCostos, FilaNuevaDelAuxiliar } from '../../puertos/labores.js';

/**
 * Las filas del auxiliar de una división: por cada renglón, una que resta en el origen y otra que suma en el ciclo
 * nuevo (los dos lados comparten el renglón como `origen_id`). Los renglones de sus ajustes (CU-6e) van igual, salvo
 * los que fueron a variación, que no tocaron el ciclo nuevo. Con `esReversa` van al revés: es la anulación.
 */
function filasDeTraslado(division: DivisionDeCiclo, { fecha, esReversa }: { fecha: string; esReversa: boolean }) {
  const { empresaId, localidadId, cicloDeOrigenId, cicloNuevoId, renglones, ajustes } = division.instantanea();
  const signo = esReversa ? 1 : -1;
  const base = { empresaId: empresaId.valor, localidadId, fecha, parcelaId: null, esReversa };
  const todos = [
    ...renglones.map((r) => ({ id: r.id.valor, rubroId: r.rubroId, montoCentavos: r.montoCentavos, alCiclo: true })),
    ...ajustes.map((r) => ({ ...r, alCiclo: r.tratamiento === 'al_ciclo' })),
  ];
  return todos.flatMap((renglon): FilaNuevaDelAuxiliar[] => {
    const comunes = { ...base, rubroId: renglon.rubroId, origen: 'traslado_entre_ciclos', origenId: renglon.id };
    const delOrigen = { ...comunes, cicloId: cicloDeOrigenId, montoCentavos: signo * renglon.montoCentavos };
    const delNuevo = { ...comunes, cicloId: cicloNuevoId, montoCentavos: -signo * renglon.montoCentavos };
    return renglon.alCiclo ? [delOrigen, delNuevo] : [delOrigen];
  });
}

/** Agrega al auxiliar el traslado de la división (o su reversa) con la fecha dada. */
export async function trasladarEnElAuxiliar(
  auxiliar: AuxiliarDeCostos,
  division: DivisionDeCiclo,
  opciones: { fecha: string; esReversa: boolean },
): Promise<void> {
  for (const fila of filasDeTraslado(division, opciones)) await auxiliar.agregar(fila);
}
