/** Lo que el contador debe revisar de un hecho y el cierre de mes recuerda; la base solo admite estos. */
export const AVISOS_DEL_HECHO = [
  'nota_de_ejercicio_anterior',
  'soporte_de_ejercicio_anterior',
  'soporte_retirado_de_ejercicio_anterior',
  'reclasificacion_de_ejercicio_anterior',
  'costo_de_activo_de_ejercicio_anterior',
] as const;

export type AvisoDelHecho = (typeof AVISOS_DEL_HECHO)[number];
