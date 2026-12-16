import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { PermisosDeDeclaraciones } from './acciones-de-declaracion';

/** Lo que quien mira puede hacer con las declaraciones; solo oculta, el servidor valida siempre. */
export function usarPermisosDeDeclaraciones(puedePagarConBancos: boolean): PermisosDeDeclaraciones {
  const sesion = usarSesion();
  return {
    preparar: sesion.puede('planilla.declaraciones.preparar'),
    presentar: sesion.puede('planilla.declaraciones.presentar'),
    pagar: sesion.puede('planilla.declaraciones.pagar'),
    anular: sesion.puede('planilla.declaraciones.anular'),
    verMontos: sesion.puede('planilla.montos.ver'),
    puedePagarConBancos,
  };
}
