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
  definirConfiguracion({
    clave: 'planilla.isr.mes_de_retencion',
    descripcion:
      'A qué mes pertenece el ISR retenido de una planilla: el de su fecha de devengo (`devengo`) o el de su fecha de pago (`pago`). Por omisión es el de la fecha de pago, porque la retención se hace al pagar o acreditar el sueldo; cambiarlo cambia qué monto se paga a la SAT en cada mes.',
    esquema: z.enum(['devengo', 'pago']),
    predeterminado: 'pago',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.isr.pago_antes_del_cierre',
    descripcion:
      'Qué hace la planilla si se paga el ISR retenido de un mes que todavía no termina: `bloquear` (por omisión: con el criterio de pago, en el mes todavía se pagan recibos con ISR y el pago quedaría corto) o `avisar` (la ley no prohíbe enterar antes; se acepta con un aviso).',
    esquema: z.enum(['bloquear', 'avisar']),
    predeterminado: 'bloquear',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
];
