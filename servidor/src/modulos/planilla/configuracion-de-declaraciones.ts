import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/**
 * La declaración del IGSS y el ISR retenido (`docs/modulos/diseno-planilla.md` §10.4 y §32, PL-10 y PL-10d); solo en los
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
    clave: 'planilla.igss.base_minima_por_periodo',
    descripcion:
      'Con qué base se estima la cuota mínima del IGSS de quien cobra por semana o catorcena: `por_dias` (el mínimo diario de los días que se declaran) o `mes_completo` (el mínimo mensual). Es solo el estimado; manda la cifra del portal del IGSS.',
    esquema: z.enum(['por_dias', 'mes_completo']),
    predeterminado: 'por_dias',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.igss.tolerancia_de_redondeo',
    descripcion:
      'Cuántos quetzales puede diferir la boleta del IGSS de lo calculado sin pedir motivo, y cuánto puede ser menor que las cuotas sin que se rechace.',
    esquema: z.number().nonnegative().max(10).multipleOf(0.01),
    predeterminado: 1,
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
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
  definirConfiguracion({
    clave: 'planilla.declaraciones.con_alcance_parcial',
    descripcion:
      'Qué ve y hace en la declaración del IGSS y en el ISR retenido quien no ve la empresa entera (todas las localidades y todos los grupos de pago): `ocultar` (por omisión: no ve cifras ni actúa) o `permitir` (según sus permisos). Con `permitir`, quien ve parte del personal puede deducir por diferencia los salarios del resto. Rige solo en Planilla: quien puede ver los movimientos del banco o las partidas y reportes contables ve ahí el pago al IGSS y a la SAT.',
    esquema: z.enum(['ocultar', 'permitir']),
    predeterminado: 'ocultar',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
];
