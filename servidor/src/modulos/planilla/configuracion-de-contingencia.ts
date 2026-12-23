import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import {
  AVISOS_DE_CONTINGENCIA,
  NATURALEZA_SUGERIDA,
  NATURALEZAS_DE_CONTINGENCIA,
} from './dominio/contingencia-laboral.js';

/**
 * La clasificación de los avisos de la contingencia laboral (`docs/modulos/diseno-planilla.md` §34). Que los avisos salgan no
 * se configura: protegen al patrono. Solo se configura cómo se clasifican, que es criterio del contador de cada empresa.
 */
export const configuracionDeContingencia: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.contingencia.naturaleza_de_avisos',
    descripcion:
      'Cómo clasifica la empresa cada aviso de la contingencia laboral según la sección 21 de la NIIF para las PYMES: «obligacion» (ya nació: se provisiona) o «posible» (solo se revela). El valor de fábrica es una sugerencia: confírmela con su contador. Cambiarlo a «posible» solo cambia cómo se presenta en la contabilidad; no quita ni reduce lo que se debe a los trabajadores.',
    esquema: z.partialRecord(
      z.enum(AVISOS_DE_CONTINGENCIA as [string, ...string[]]),
      z.enum(NATURALEZAS_DE_CONTINGENCIA),
    ),
    predeterminado: { ...NATURALEZA_SUGERIDA },
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
];
