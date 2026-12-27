import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { ESPECIES } from './dominio/especies.js';
import { TOPES_POR_OMISION, type TopeDeMortalidad } from './dominio/tope-de-mortalidad.js';

/** Un número desde 0 por especie; lo que la empresa no da, lo ponen los valores iniciales. */
const porEspecie = (valor: z.ZodNumber) => z.partialRecord(z.enum(ESPECIES), valor.min(0));

const porOmision = (campo: keyof TopeDeMortalidad): Record<string, number> =>
  Object.fromEntries(Object.entries(TOPES_POR_OMISION).map(([especie, tope]) => [especie, tope[campo]]));

/**
 * El tope diario de muertes y descartes sin causa de los lotes por cabezas. Subirlo debilita el control contra ventas
 * anotadas como muertes: exige motivo y queda en la auditoría permanente. En preparación: se publica con las pantallas.
 */
export const configuracionDeLotes: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'ganaderia.lotes.mortalidad_sin_causa_porcentaje',
    descripcion: 'Porcentaje del lote que se puede anotar como muerto o descartado en un día sin decir la causa.',
    esquema: porEspecie(z.number().max(100)),
    predeterminado: porOmision('porcentaje'),
    niveles: ['empresa', 'instalacion'],
    auditada: true,
    enPreparacion: true,
  }),
  definirConfiguracion({
    clave: 'ganaderia.lotes.mortalidad_sin_causa_cabezas',
    descripcion: 'Cabezas que se pueden anotar en un día sin decir la causa, aunque el porcentaje dé menos.',
    esquema: porEspecie(z.number().int()),
    predeterminado: porOmision('cabezas'),
    niveles: ['empresa', 'instalacion'],
    auditada: true,
    enPreparacion: true,
  }),
];
