import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPresupuestos, type Presupuesto } from '../../servicios/presupuestos.api';
import { resumenDeAprobacion } from './mensajes';
import type { Seccion } from './filas';

/** Eliminar un borrador, después de confirmarlo, y volver a la lista. */
function usarEliminacion(enviar: (accion: () => Promise<unknown>) => Promise<boolean>) {
  const avisos = usarAvisos();
  const router = useRouter();
  return async (presupuesto: Presupuesto): Promise<void> => {
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar presupuesto',
      mensaje: `Se eliminará «${presupuesto.nombre}» con todo lo que tiene anotado. No se puede deshacer.`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiPresupuestos.eliminar(presupuesto.id)))) return;
    avisos.exito('Presupuesto eliminado.');
    await router.push({ name: 'presupuestos.presupuestos' });
  };
}

/** «Guardar y usar» (aprobar) y eliminar el borrador, cada uno con su resumen antes de hacerlo. */
export function usarAccionesDePresupuesto(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();

  async function aprobar(presupuesto: Presupuesto, secciones: Seccion[]): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Guardar y usar el presupuesto',
      mensaje: resumenDeAprobacion(presupuesto, secciones),
      textoConfirmar: 'Guardar y usar',
    });
    if (!confirmado || !(await enviar(() => apiPresupuestos.aprobar(presupuesto.id)))) return;
    avisos.exito('El presupuesto quedó en uso.');
    await recargar();
  }

  return { enviando, aprobar, eliminar: usarEliminacion(enviar) };
}
