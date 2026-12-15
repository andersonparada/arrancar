import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/**
 * Los avisos de la declaración del IGSS y del ISR retenido (`docs/modulos/diseno-planilla.md` §10.4, PL-10); solo en los
 * niveles empresa e instalación.
 */
export const configuracionDeDeclaraciones: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.igss.dia_de_aviso',
    descripcion:
      'Desde qué día del mes avisa la planilla que la declaración del IGSS del mes anterior sigue sin presentarse (el plazo legal es el día 20).',
    esquema: z.number().int().min(1).max(28),
    predeterminado: 15,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'planilla.isr.dia_de_aviso',
    descripcion:
      'Desde qué día del mes avisa la planilla que el ISR retenido del mes anterior sigue sin pagarse (el plazo es de diez días hábiles).',
    esquema: z.number().int().min(1).max(28),
    predeterminado: 5,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
];
