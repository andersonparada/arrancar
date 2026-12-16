import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiTrabajadores, type FichaDeTrabajador } from '../../servicios/trabajadores.api';
import { textoDeAviso } from './opciones-de-trabajador';
import { datosDeTerminacion, terminacionCerrada } from './edicion-de-cambios-de-ficha';
import { usarCambioConVentana } from './usar-cambio-con-ventana';

/** Confirma, ejecuta y, si el servidor lo rechaza, muestra su mensaje. Dice si se hizo. */
async function confirmarYHacer(
  confirmacion: Parameters<ReturnType<typeof usarAvisos>['confirmar']>[0],
  hacer: () => Promise<unknown>,
  mensajes: { exito: string; error: string },
): Promise<boolean> {
  const avisos = usarAvisos();
  if (!(await avisos.confirmar(confirmacion))) return false;
  try {
    await hacer();
    avisos.exito(mensajes.exito);
    return true;
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : mensajes.error);
    return false;
  }
}

/** Anular la terminación: confirma y reabre la relación. @returns Si se anuló. */
const anularLaTerminacion = (id: string): Promise<boolean> =>
  confirmarYHacer(
    {
      titulo: 'Anular la terminación',
      mensaje:
        'Se reabre la relación como si no hubiera terminado: la persona vuelve a entrar en las planillas siguientes.',
      textoConfirmar: 'Anular la terminación',
    },
    () => apiTrabajadores.anularTerminacion(id),
    { exito: 'Terminación anulada.', error: 'No se pudo anular la terminación.' },
  );

/** Eliminar a la persona: confirma diciendo que no se puede deshacer. @returns Si se eliminó. */
const eliminarAlTrabajador = (id: string, nombre: string): Promise<boolean> =>
  confirmarYHacer(
    {
      titulo: 'Eliminar trabajador',
      mensaje: `¿Eliminar a ${nombre}? Se borra su ficha, sus relaciones y sus condiciones y no se puede deshacer. Si ya tiene recibos el sistema no lo permite: en ese caso termine su relación.`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    },
    () => apiTrabajadores.eliminar(id),
    { exito: 'Trabajador eliminado.', error: 'No se pudo eliminar al trabajador.' },
  );

/** Terminar la relación y mostrar los avisos que el servidor dejó (posible contrato indefinido, protección registrada…). */
async function terminarYAvisar(id: string, edicion: Parameters<typeof datosDeTerminacion>[0]): Promise<void> {
  const ficha = await apiTrabajadores.terminar(id, datosDeTerminacion(edicion));
  const avisos = usarAvisos();
  for (const codigo of ficha.avisosDeLaTerminacion ?? []) avisos.info(textoDeAviso(codigo));
}

/** Las acciones que cambian la relación: terminar, anular la terminación y eliminar a la persona. */
export function usarAccionesDeLaRelacion(ficha: { value: FichaDeTrabajador | null }, recargar: () => Promise<void>) {
  const id = (): string => ficha.value?.trabajador.id as string;
  const terminar = usarCambioConVentana(terminacionCerrada, (edicion) => terminarYAvisar(id(), edicion), {
    exito: 'Relación terminada.',
    recargar,
  });

  return {
    terminar,
    anularTerminacion: async (): Promise<void> => {
      if (await anularLaTerminacion(id())) await recargar();
    },
    eliminar: () => eliminarAlTrabajador(id(), ficha.value?.trabajador.nombre ?? ''),
  };
}
