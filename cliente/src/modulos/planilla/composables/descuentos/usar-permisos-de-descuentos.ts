import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { PermisosDeDescuentos } from './acciones-de-descuento';

export type PermisosDeLaPantalla = PermisosDeDescuentos & {
  verMontos: boolean;
  verEmbargos: boolean;
  abonar: boolean;
  pagarReintegros: boolean;
  /** Pedir que se devuelva lo retenido de un embargo. */
  solicitarDevolucion: boolean;
};

/** Escribir descuentos mueve dinero de la persona: el servidor exige ver montos, así que sin eso no se ofrece. */
export function usarPermisosDeDescuentos(): PermisosDeLaPantalla {
  const sesion = usarSesion();
  const verMontos = sesion.puede('planilla.montos.ver');
  const conMontos = (permiso: string): boolean => verMontos && sesion.puede(permiso);
  return {
    verMontos,
    verEmbargos: sesion.puede('planilla.embargos.ver'),
    verResoluciones: conMontos('planilla.embargos.ver'),
    solicitarDevolucion: conMontos('planilla.retenciones.solicitar_liberacion'),
    editar: conMontos('planilla.descuentos.editar'),
    anular: conMontos('planilla.descuentos.anular'),
    crear: conMontos('planilla.descuentos.crear'),
    pagarAnticipos: conMontos('planilla.anticipos.pagar'),
    abonar: conMontos('planilla.anticipos.abonar'),
    reintegrar: conMontos('planilla.descuentos.reintegrar'),
    condonar: conMontos('planilla.anticipos.condonar'),
    pagarReintegros: conMontos('planilla.descuentos.pagar_reintegros'),
  };
}
