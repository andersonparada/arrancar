import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiPuestos, type Puesto } from '../../servicios/puestos.api';

/** Corre la acción y avisa; si el servidor la rechaza, muestra su mensaje (dice cómo seguir). @returns Si salió bien. */
async function intentar(accion: () => Promise<unknown>, exito: string, falla: string): Promise<boolean> {
  const avisos = usarAvisos();
  try {
    await accion();
    avisos.exito(exito);
    return true;
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : falla);
    return false;
  }
}

/** Inactivar un puesto: confirma diciendo qué cambia y qué no. @returns Si se inactivó. */
export async function inactivarPuesto(puesto: Puesto): Promise<boolean> {
  const confirmado = await usarAvisos().confirmar({
    titulo: 'Inactivar puesto',
    mensaje:
      `¿Inactivar «${puesto.nombre}»? Ya no se ofrecerá al crear condiciones nuevas. ` +
      'Quienes lo ocupan siguen igual y puede reactivarlo cuando quiera.',
    textoConfirmar: 'Inactivar',
  });
  return confirmado && intentar(() => apiPuestos.inactivar(puesto.id), 'Puesto inactivado.', 'No se pudo inactivar.');
}

/** Reactivar un puesto vuelve a ofrecerlo para condiciones nuevas. @returns Si se reactivó. */
export const reactivarPuesto = (puesto: Puesto): Promise<boolean> =>
  intentar(() => apiPuestos.reactivar(puesto.id), 'Puesto reactivado.', 'No se pudo reactivar.');

/** Eliminar un puesto: confirma y, si el servidor lo rechaza (está en uso), dice que lo inactive. @returns Si se eliminó. */
export async function eliminarPuesto(puesto: Puesto): Promise<boolean> {
  const confirmado = await usarAvisos().confirmar({
    titulo: 'Eliminar puesto',
    mensaje:
      `¿Eliminar el puesto «${puesto.nombre}»? Se borra del catálogo y no se puede deshacer. ` +
      'Si alguna condición de trabajador lo usó, el sistema no lo permite: en ese caso inactívelo.',
    textoConfirmar: 'Eliminar',
    peligroso: true,
  });
  return confirmado && intentar(() => apiPuestos.eliminar(puesto.id), 'Puesto eliminado.', 'No se pudo eliminar.');
}
