import { and, eq, gte, isNull, lte, or } from 'drizzle-orm';
import { condiciones } from './condiciones.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

/** La condición vigente, de una relación vigente, en la fecha. */
export const vigenteEnLaFecha = (fecha: string) =>
  and(
    lte(relacionesLaborales.fechaDeInicio, fecha),
    or(isNull(relacionesLaborales.fechaDeFin), gte(relacionesLaborales.fechaDeFin, fecha)),
    lte(condiciones.vigenteDesde, fecha),
    or(isNull(condiciones.vigenteHasta), gte(condiciones.vigenteHasta, fecha)),
  );

export const conSuRelacion = eq(relacionesLaborales.id, condiciones.relacionId);
