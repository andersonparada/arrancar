import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const NIVELES = ['empresa', 'instalacion'] as const;

/** El aviso de «solo el mínimo» es provisional hasta que lo confirme el abogado laboral (diseño §6.4). */
const AVISO_DE_SOLO_EL_MINIMO =
  'Pagar solo el mínimo en el día corto puede quedar por debajo del salario semanal íntegro (Constitución, art. 102 g). Consúltelo con su abogado.';

/** El día corto de la finca, p. ej. el sábado de medio día (`diseno-dia-de-la-cuadrilla.md` §6.4). */
export const configuracionDeDias: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.asueto.reparto_de_la_tarde',
    descripcion:
      'Medio asueto con unidades que nadie separó en mañana y tarde: proponer un reparto por horas, que la oficina confirma o corrige, o pedir siempre la cantidad. Responder y pagar la tarde con 50 % más no se configuran: los manda la ley (CT arts. 121 y 128).',
    esquema: z.enum(['por_horas', 'sin_propuesta']),
    predeterminado: 'por_horas',
    niveles: ['cuenta', 'empresa'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.asueto.comision_con_sueldo',
    descripcion:
      'Pagar el asueto sobre la comisión de quien además tiene sueldo, jornal o destajo. Apagado (por omisión), el recibo solo avisa. Encendido, paga en su propia línea la comisión de los días en que se ganó entre los días trabajados en ellos, aunque se pague después; la de una semana paga el asueto de la semana siguiente. A jornal, destajo y mixto sin sueldo fijo cuentan los días anotados o los que se declaren al anotar la comisión; sin ninguno solo avisa. La línea lleva su día de descanso cuando corresponde y entra en IGSS, ISR, aguinaldo, Bono 14, vacaciones e indemnización. El sueldo por mes o quincena ya incluye su asueto: solo se paga el de la comisión. Si ya lo anotaba a mano como comisión, deje de hacerlo para no pagarlo dos veces. La ley no aclara el pago combinado: consúltelo con su contador o abogado. Apagarlo después de venir pagándolo puede tomarse como una rebaja de salario. No cambia lo ya aprobado ni paga asuetos de recibos que ya avisaron que no se calcularon. Quien cobra solo comisión lo recibe siempre.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.dias.dia_corto_por_hora',
    descripcion: `Qué se le paga a quien va por hora en un día corto que es su jornada normal: el día ordinario completo, o las horas con el mínimo garantizado. ${AVISO_DE_SOLO_EL_MINIMO} Si el complemento al salario mínimo está apagado, se paga el día completo.`,
    esquema: z.enum(['dia_completo', 'minimo_garantizado']),
    predeterminado: 'dia_completo',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.dias.quien_dice_el_dia_corto',
    descripcion:
      'Cuando no hay horario fijado, quién puede decir en un sábado que ese es el horario normal: el caporal al anotar el día, o solo la oficina (quien puede fijar horarios).',
    esquema: z.enum(['caporal', 'oficina']),
    predeterminado: 'caporal',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.dias.extra_del_dia_corto',
    descripcion:
      'En un día corto, desde cuándo es hora extra: desde la salida, o solo lo que pasa del límite de la semana (lo que cabe en el límite queda por revisar, nunca se descarta).',
    esquema: z.enum(['desde_la_salida', 'desde_el_limite_semanal']),
    predeterminado: 'desde_la_salida',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.jornada.limite_semanal',
    descripcion:
      'Horas ordinarias de una semana (Constitución, art. 102 g: 44 de trabajo efectivo diurno; Código de Trabajo, art. 116). Solo cuenta para las horas extra del día corto; no decide cuándo un día está completo.',
    esquema: z.enum(['44', '45', '48']),
    predeterminado: '44',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.dias.semanas_para_avisar_fin_de_semana',
    descripcion:
      'Un sábado o un domingo sin anotar se avisa solo si la cuadrilla anotó ese día de la semana en las últimas tantas semanas. Con 0 no se avisan sábados ni domingos. Si el horario de ese día está fijado, se espera siempre, aunque aquí diga 0.',
    esquema: z.number().int().min(0).max(12),
    predeterminado: 4,
    niveles: NIVELES,
    publica: false,
  }),
  definirConfiguracion({
    clave: 'planilla.dias.sabados_cortos_para_avisar',
    descripcion:
      'Con cuántos sábados anotados seguidos en que todos pidieron salir antes se avisa que ya puede ser costumbre.',
    esquema: z.number().int().min(1).max(8),
    predeterminado: 2,
    niveles: NIVELES,
    publica: false,
  }),
];
