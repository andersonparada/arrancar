/** A dónde se puede ir desde las pantallas de jornadas: un enlace sale solo con los permisos que pide su destino. */
type Puede = (permiso: string) => boolean;

/** La pantalla de repartir pide además ver las jornadas. */
export const puedeIrARepartir = (puede: Puede): boolean =>
  puede('planilla.jornadas-de-cuadrilla.repartir') && puede('planilla.jornadas-de-cuadrilla.ver');

export const enlacesDelReparto = (puede: Puede) => ({
  /** Corregir anula la jornada y anota otra. */
  corregirJornada: puede('planilla.jornadas-de-cuadrilla.crear') && puede('planilla.jornadas-de-cuadrilla.anular'),
  fichaDelTrabajador: puede('planilla.trabajadores.ver'),
  editarCuadrilla: puede('planilla.cuadrillas.editar'),
});
