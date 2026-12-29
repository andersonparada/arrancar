import { MENSAJES_DE_EXCLUSION_DE_PLANILLA } from './errores-de-protecciones.js';

/** Restricciones de exclusión (rangos que no pueden traslaparse) y lo que se le dice al usuario. */
export const MENSAJES_DE_EXCLUSION: Readonly<Record<string, string>> = {
  vigencias_de_combustible_sin_traslape: 'Esa vigencia se traslapa con otra del mismo combustible.',
  relaciones_laborales_sin_traslape: 'Las fechas se traslapan con otra relación laboral de la misma persona.',
  condiciones_sin_traslape: 'Las fechas se traslapan con otra condición de la misma relación.',
  usos_sin_traslape: 'Ese período se traslapa con otro uso de la parcela.',
  resoluciones_fiscales_sin_traslape:
    'Esas fechas se cruzan con otra resolución de la misma clase: cierre la anterior.',
  emisiones_del_libro_sin_traslape: 'Esos folios del libro ya fueron usados por otra emisión.',
  autorizaciones_del_libro_sin_traslape: 'Esos folios ya están cubiertos por otra autorización del libro.',
  categorias_de_animales_sin_traslape: 'Esa categoría se traslapa con otra del mismo animal.',
  ubicaciones_sin_traslape: 'Esa ubicación se traslapa con otra del mismo animal.',
  propiedades_de_animales_sin_traslape: 'Esa propiedad se traslapa con otra del mismo animal.',
  ...MENSAJES_DE_EXCLUSION_DE_PLANILLA,
  animales_en_lotes_sin_traslape: 'Ese animal ya está en otro lote en esas fechas.',
};
