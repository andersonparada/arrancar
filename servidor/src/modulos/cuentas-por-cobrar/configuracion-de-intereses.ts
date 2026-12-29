import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const P = 'cuentas-por-cobrar.intereses';

/**
 * El interés por mora (VCJ-15). La tasa de referencia es de la instalación y sin ella nadie lo enciende; el factor solo
 * puede apretar el tope, nunca pasar del doble del promedio.
 */
export const CONFIGURACION_DE_INTERESES: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: `${P}.promedio_de_referencia`,
    descripcion:
      'Interés por mora: promedio ponderado de la tasa activa de los bancos en quetzales, en porcentaje anual (Banco de Guatemala). Sin él no se puede encender.',
    esquema: z.number().positive().max(100).multipleOf(0.01).nullable(),
    predeterminado: null,
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: `${P}.fuente_de_referencia`,
    descripcion: 'Interés por mora: de dónde se tomó el promedio de la tasa activa.',
    esquema: z.string().trim().min(1).max(200).nullable(),
    predeterminado: null,
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: `${P}.fecha_de_referencia`,
    descripcion: 'Interés por mora: fecha del promedio de la tasa activa (AAAA-MM-DD).',
    esquema: z.iso.date().nullable(),
    predeterminado: null,
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: `${P}.factor_de_tope`,
    descripcion: 'Interés por mora: veces el promedio bancario desde donde se bloquea una tasa.',
    esquema: z.number().min(1).max(2),
    predeterminado: 2,
    niveles: ['instalacion'],
  }),
  definirConfiguracion({
    clave: `${P}.dias_de_gracia`,
    auditada: true,
    descripcion:
      'Días después del vencimiento que no se cobran en los pactos de interés por mora que se registren desde ahora.',
    esquema: z.number().int().min(0).max(30),
    predeterminado: 0,
    niveles: ['empresa'],
  }),
];
