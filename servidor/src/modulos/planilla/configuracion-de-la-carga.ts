import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const NIVELES = ['empresa', 'instalacion'] as const;

/** Días hábiles de vacaciones de un período anual (Código de Trabajo, art. 130). */
export const DIAS_DE_UN_PERIODO_DE_VACACIONES = 15;

/**
 * Los ajustes de la carga inicial y de la partida de las provisiones (`docs/modulos/diseno-planilla.md` §29, PL-13).
 * Los dos que muestran más dinero o cambian la partida de la contabilidad son auditados.
 */
export const configuracionDeLaCarga: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.carga_inicial.montos_en_revision',
    descripcion:
      'Qué dinero muestra la revisión del cierre de la carga inicial: «ninguno» (solo cantidades) o «totales» (la suma por tipo de provisión; nunca por persona ni el ISR).',
    esquema: z.enum(['ninguno', 'totales']),
    predeterminado: 'ninguno',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.carga_inicial.tope_de_dias_de_vacaciones',
    descripcion: `Días de vacaciones pendientes al corte a partir de los cuales la revisión del cierre avisa: 30 por omisión, dos períodos de ${DIAS_DE_UN_PERIODO_DE_VACACIONES} días (cifra pendiente de confirmar por el abogado laboral, Código de Trabajo, art. 136).`,
    esquema: z.number().int().min(1).max(999),
    predeterminado: 2 * DIAS_DE_UN_PERIODO_DE_VACACIONES,
    niveles: NIVELES,
    publica: false,
  }),
  definirConfiguracion({
    clave: 'planilla.contabilidad.detalle_de_provisiones',
    requiereModulo: 'contabilidad',
    descripcion:
      'Cómo se muestran las provisiones en la partida de Contabilidad: una línea por trabajador (por omisión) o una por tipo de provisión. En los dos casos el control por persona vive en Planilla.',
    esquema: z.enum(['por_trabajador', 'por_rol']),
    predeterminado: 'por_trabajador',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
];
