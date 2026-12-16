import type { AutorizacionJudicial, DatosDeProteccion } from '../../dominio/reglas-de-proteccion-de-maternidad.js';

/**
 * Una protección por embarazo o lactancia como la ve quien tiene `planilla.embarazo-y-lactancia.ver`. Dato de salud: este DTO
 * solo viaja por la ruta propia de la sección y nunca se suma a la ficha, las listas, el Excel ni los reportes.
 */
export interface ProteccionDeMaternidadDto extends DatosDeProteccion {
  id: string;
  trabajadorId: string;
  relacionId: string;
  fechaFinDeProteccion: string | null;
  /** El último día de la protección: el cierre o el fin de la lactancia, el que llegue primero; `null` si sigue abierta. */
  protegidaHasta: string | null;
  autorizacion: AutorizacionJudicial | null;
  anuladaEn: string | null;
}

/** La sección de la ficha: las protecciones de la persona y los meses con que se propone el fin de la lactancia. */
export interface SeccionDeProteccionDto {
  protecciones: ProteccionDeMaternidadDto[];
  /** Los meses de lactancia que se proponen desde el parto (la ley o lo que la empresa alargó); `null` si no hay cifra. */
  mesesDeLactanciaPropuestos: number | null;
}
