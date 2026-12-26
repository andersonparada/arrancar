import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const NIVELES = ['empresa', 'instalacion'] as const;

/** El aviso de «solo el mínimo» es provisional hasta que lo confirme el abogado laboral (diseño §6.4). */
const AVISO_DE_SOLO_EL_MINIMO =
  'Pagar solo el mínimo en el día corto puede quedar por debajo del salario semanal íntegro (Constitución, art. 102 g). Consúltelo con su abogado.';

/** El día corto de la finca, p. ej. el sábado de medio día (`diseno-dia-de-la-cuadrilla.md` §6.4). */
export const configuracionDeDias: DefinicionConfiguracion[] = [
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
];
