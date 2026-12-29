import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { configuracionDeAnticipos } from './configuracion-de-anticipos.js';
import { configuracionDeDescuentos } from './configuracion-de-descuentos.js';
import { configuracionDeCuadrillas } from './configuracion-de-cuadrillas.js';
import { configuracionDelMinimo } from './configuracion-del-minimo.js';
import { configuracionDeDias } from './configuracion-de-dias.js';
import { configuracionDeAprobacion } from './configuracion-de-aprobacion.js';
import { configuracionDeContingencia } from './configuracion-de-contingencia.js';
import { configuracionDeDescuentosDelFiniquito } from './configuracion-de-descuentos-del-finiquito.js';
import { configuracionDeFiniquito } from './configuracion-de-finiquito.js';
import { configuracionDeDeclaraciones } from './configuracion-de-declaraciones.js';
import { configuracionDePagos } from './configuracion-de-pagos.js';
import { configuracionDeEmbargos } from './configuracion-de-embargos.js';
import { configuracionDeImpresion } from './configuracion-de-impresion.js';
import { configuracionDeContabilidad } from './configuracion-de-contabilidad.js';
import { configuracionDeLaCarga } from './configuracion-de-la-carga.js';
import { configuracionDeTerminacion } from './configuracion-de-terminacion.js';

const NIVELES = ['empresa', 'instalacion'] as const;

/**
 * Los ajustes de Planilla; en los niveles empresa e instalación (`docs/modulos/diseno-planilla.md` §10.4), salvo los del
 * salario mínimo, que el dueño quiso por cuenta y empresa. Los que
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
    // Cambia el cálculo de lo que se paga: es de cada empresa, con motivo y rastro (SOP-1b).
    niveles: ['empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.provisiones.indemnizacion',
    descripcion:
      'Cómo se provisiona la indemnización en cada recibo: ninguna, o la fiscal (el porcentaje fiscal sobre la base de indemnización).',
    esquema: z.enum(['ninguna', 'fiscal']),
    predeterminado: 'ninguna',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.provisiones.indemnizacion_en_contratos_a_plazo',
    descripcion:
      'Si se provisiona indemnización a los contratos a plazo fijo y por obra determinada. Por omisión no: solo se indemniza el contrato indefinido despedido sin causa justa.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.provisiones.indemnizacion_en_toda_terminacion',
    descripcion:
      'Para la empresa que indemniza siempre por voluntad, reglamento o pacto colectivo: con «sí», la provisión de indemnización nunca se libera al liquidar a una persona. Con «no» (por omisión) se libera solo cuando la causa no da derecho a ella: renuncia, fin de un plazo u obra que no forma cadena, o cuando la misma planilla la paga. Las demás causas (despido, mutuo acuerdo, muerte, causa desconocida) la dejan retenida para el ajuste del cierre.',
    esquema: z.boolean(),
    predeterminado: false,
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
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.septimo.permiso_con_goce_acredita',
    descripcion:
      'Permiso con goce y séptimo día: con «sí» (por omisión), el día de permiso con goce cuenta como día y suma a lo devengado, así que no rebaja el séptimo; con «no», lo rebaja como una falta. Cambiarlo pide el motivo y queda quién lo hizo.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['cuenta', 'empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.septimo.falta_injustificada',
    descripcion:
      'Séptimo cuando hay una falta sin justificar: en proporción a lo trabajado (por omisión) o se pierde el de la semana. Se quita solo lo ganado a jornal o por hora: la sexta parte de lo ganado a destajo se paga siempre. No aplica a permisos, IGSS, asuetos, vacaciones ni medios días. La ley no dice que el séptimo se pierda por una falta: un inspector o un juez puede ordenar pagar la diferencia y multar.',
    esquema: z.enum(['proporcional', 'se_pierde']),
    predeterminado: 'proporcional',
    // Cambia el cálculo de lo que se paga: es de cada empresa, con motivo y rastro.
    niveles: ['empresa'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.septimo.comision_con_sueldo',
    descripcion:
      'Pagar el día de descanso sobre la comisión de quien además tiene sueldo por mes o quincena (encendido por omisión); quien cobra solo comisión, jornal, destajo o sueldo por semana lo recibe siempre. Si se apaga, la comisión de quien tiene sueldo por mes o quincena dejará de pagar el día de descanso. La ley ordena una sexta parte a quien cobra comisión y no aclara qué pasa si además hay sueldo: un juez o un inspector puede ordenar pagarla con prestaciones e IGSS, y multar. Lo más seguro es dejarlo encendido. Si la empresa ya lo venía pagando, quitarlo puede tomarse como una rebaja de salario. No cambia lo ya aprobado.',
    esquema: z.boolean(),
    predeterminado: true,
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
  definirConfiguracion({
    clave: 'planilla.contratos.modalidad_temporal_predeterminada',
    descripcion:
      'Cómo se propone el plazo de un puesto temporal (en el formulario del trabajador y en el alta rápida cuando no se indica el tipo de contrato): «hecho» (a plazo fijo por un hecho, que se describe; no dispara la presunción de contrato indefinido del art. 84) o «fecha» (a plazo fijo hasta una fecha).',
    esquema: z.enum(['hecho', 'fecha']),
    predeterminado: 'hecho',
    niveles: NIVELES,
    publica: true,
  }),
  definirConfiguracion({
    clave: 'planilla.relaciones.dias_sin_actividad',
    descripcion:
      'Días sin novedades tras los cuales una relación por jornal, destajo o mixto avisa «sin actividad» y propone terminarla por fin de plazo u obra (7 a 365).',
    esquema: z.number().int().min(7).max(365),
    predeterminado: 30,
    niveles: NIVELES,
    publica: false,
  }),
  definirConfiguracion({
    clave: 'planilla.antiguedad.dias_de_hueco_que_no_cortan',
    descripcion:
      'Entre una relación de temporada terminada y la siguiente, cuántos días de hueco como máximo no cortan la antigüedad. Sin valor, el hueco no se evalúa y se avisa siempre (cifra pendiente del abogado).',
    esquema: z.number().int().min(0).max(3650).nullable(),
    predeterminado: null,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.antiguedad.dias_de_hueco_minimo',
    descripcion:
      'Tope de la instalación para los días de hueco que no cortan la antigüedad: la empresa puede subirlos, nunca bajarlos de aquí (un hueco mayor que no corta favorece al trabajador).',
    esquema: z.number().int().min(0).max(3650).nullable(),
    predeterminado: null,
    niveles: ['instalacion'],
    publica: false,
    auditada: true,
  }),
  ...configuracionDeAprobacion,
  ...configuracionDeFiniquito,
  ...configuracionDeDescuentosDelFiniquito,
  ...configuracionDeContingencia,
  ...configuracionDeEmbargos,
  ...configuracionDeAnticipos,
  ...configuracionDeDescuentos,
  ...configuracionDePagos,
  ...configuracionDeDeclaraciones,
  ...configuracionDeImpresion,
  ...configuracionDeLaCarga,
  ...configuracionDeTerminacion,
  ...configuracionDeContabilidad,
  ...configuracionDeCuadrillas,
  ...configuracionDelMinimo,
  ...configuracionDeDias,
];
