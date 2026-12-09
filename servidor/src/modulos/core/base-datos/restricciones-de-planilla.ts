import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/** Las cifras de la ley solo se agregan: la aplicación no las cambia ni las borra (corregir es agregar otra versión). */
const SOLO_AGREGAR: RestriccionDePrivilegios = { sin: ['update', 'delete'] };

/**
 * Planilla (`docs/modulos/diseno-planilla.md` §5.24). Cada paso suma aquí las tablas que crea; un módulo con alguna
 * tabla en el mapa las debe tener todas (lo revisa una prueba).
 */
export const RESTRICCIONES_DE_PLANILLA: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'planilla.parametros_legales': SOLO_AGREGAR,
  'planilla.salarios_minimos': SOLO_AGREGAR,
  'planilla.circunscripciones': SOLO_AGREGAR,
  'planilla.escala_de_suspension_sin_igss': SOLO_AGREGAR,
  'planilla.asuetos_laborales': SOLO_AGREGAR,
  'planilla.fiestas_locales': null,
  'planilla.datos_patronales': null,
  'planilla.conceptos': null,
  'planilla.conceptos_base': null,
  'planilla.puestos': null,
  'planilla.conceptos_de_puesto': null,
};
