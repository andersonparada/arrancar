import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { configuracionDeAprobacion } from './configuracion-de-aprobacion.js';

const NIVELES = ['empresa', 'instalacion'] as const;

/**
 * Los ajustes de Planilla; solo en los niveles empresa e instalación (`docs/modulos/diseno-planilla.md` §10.4). Los que
 * cambian un cálculo legal o apagan un control son auditados: el cambio exige motivo y deja rastro.
 */
export const configuracionDePlanilla: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.trabajadores.permitir_sin_igss',
    descripcion:
      'Si se pueden dar de alta trabajadores sin afiliar al IGSS (con su motivo). Apagarlo exige que todos entren afiliados.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.calculo.dias_por_mes',
    descripcion:
      'Divisor del salario mensual y de los días de los pagos mensuales y quincenales: 30 (mes comercial) o los días reales del mes.',
    esquema: z.union([z.literal(30), z.literal('reales')]),
    predeterminado: 30,
    niveles: NIVELES,
    publica: false,
  }),
  definirConfiguracion({
    clave: 'planilla.provisiones.indemnizacion',
    descripcion:
      'Cómo se provisiona la indemnización en cada recibo: ninguna, o la fiscal (el porcentaje fiscal sobre la base de indemnización).',
    esquema: z.enum(['ninguna', 'fiscal']),
    predeterminado: 'fiscal',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.contingencia.cuotas_omitidas',
    descripcion:
      'Qué hace la planilla con las cuotas del IGSS, IRTRA e INTECAP que no se cotizaron: solo revelarlas en el reporte, o provisionarlas cada mes contra un gasto no deducible.',
    esquema: z.enum(['revelar', 'provisionar']),
    predeterminado: 'revelar',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.septimo.dias_de_la_semana',
    descripcion:
      'Días de la semana «según costumbre» entre los que se divide lo devengado para pagar el séptimo día: 6 (por omisión) o 5.',
    esquema: z.union([z.literal(5), z.literal(6)]),
    predeterminado: 6,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.bonificacion.jornada_parcial',
    descripcion:
      'Cómo se paga la bonificación incentivo con jornada parcial: completa, o proporcional a las horas contra las 44 de la jornada diurna.',
    esquema: z.enum(['completa', 'proporcional']),
    predeterminado: 'completa',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.sin_dpi.dias_por_anio',
    descripcion:
      'Días pagados sin DPI por persona y año calendario antes de pedir un motivo al aprobar la planilla (control interno, no plazo legal).',
    esquema: z.number().int().min(1).max(365),
    predeterminado: 30,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  ...configuracionDeAprobacion,
];
