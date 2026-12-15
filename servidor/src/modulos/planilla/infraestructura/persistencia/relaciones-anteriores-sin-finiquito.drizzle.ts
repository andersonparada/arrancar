import type { RelacionDeLaCadena } from './cadena-de-relaciones.drizzle.js';

/**
 * Las relaciones (de las dadas) cuya persona tuvo antes otra relación ya terminada que nunca se liquidó: el finiquito de
 * la nueva lo avisa para que no se pierda la anterior (`relacion_anterior_sin_finiquito`). Mira el historial completo de
 * la persona, sin alcance de localidad o grupo.
 */
export function relacionesAnterioresSinFiniquito(
  relaciones: Pick<RelacionDeLaCadena, 'id' | 'trabajadorId' | 'fechaDeInicio'>[],
  delTrabajador: RelacionDeLaCadena[],
): Set<string> {
  const sinLiquidar = delTrabajador.filter(({ fechaDeFin, conFiniquito }) => fechaDeFin !== null && !conFiniquito);
  const conAnterior = relaciones.filter((relacion) =>
    sinLiquidar.some(
      ({ trabajadorId, fechaDeFin }) => trabajadorId === relacion.trabajadorId && fechaDeFin! < relacion.fechaDeInicio,
    ),
  );
  return new Set(conAnterior.map(({ id }) => id));
}
