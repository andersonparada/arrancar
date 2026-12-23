import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { Caja, DatosCaja } from '../../servicios/cajas.api';

/** Lo que muestra cada campo del formulario mientras se edita una caja. */
export interface EdicionDeCaja {
  id: string | null;
  nombre: string;
  localidadId: string | null;
  bodegaId: string | null;
  activa: boolean;
  /** La caja de venta directa: solo se le cambian la bodega y la localidad. */
  directa: boolean;
}

/** El formulario con los datos de la caja, o vacío si es nueva. */
export function edicionDe(caja?: Caja): EdicionDeCaja {
  if (!caja) return { id: null, nombre: '', localidadId: null, bodegaId: null, activa: true, directa: false };
  return {
    id: caja.id,
    nombre: textoDeEdicion(caja.nombre),
    localidadId: caja.localidadId,
    bodegaId: caja.bodegaId,
    activa: caja.activa,
    directa: caja.clase === 'directa',
  };
}

/** Lo que se manda al servidor. */
export const datosDeCaja = (edicion: EdicionDeCaja): DatosCaja => ({
  nombre: edicion.nombre,
  localidadId: edicion.localidadId,
  bodegaId: edicion.bodegaId,
  activa: edicion.activa,
});

/** Lo que se le pregunta al operador antes de eliminar. */
export const mensajeDeEliminacion = (nombre: string): string =>
  `Se eliminará la caja «${nombre}» y se quitará el acceso de los usuarios que la tienen asignada. Si ya se usó no se podrá eliminar; en ese caso inactívela desde Editar. Esta acción no se puede deshacer.`;
