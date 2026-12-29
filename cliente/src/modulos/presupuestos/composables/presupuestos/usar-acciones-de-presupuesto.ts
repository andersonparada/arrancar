import { computed, ref, type Ref } from 'vue';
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

interface Aprobacion {
  presupuesto: Ref<Presupuesto | null>;
  secciones: Ref<Seccion[]>;
  fallo: Ref<boolean>;
  recargar: () => Promise<void>;
  esperarGuardados: () => Promise<boolean>;
  hayAMedias: () => boolean;
}

/** El resumen de lo que se va a aprobar, ya guardado y releído; `null` si algo no se guardó o no se pudo releer. */
function usarResumen({ presupuesto, secciones, fallo, recargar, esperarGuardados, hayAMedias }: Aprobacion) {
  const avisos = usarAvisos();
  return async () => {
    if (!(await esperarGuardados())) {
      avisos.error('Un cambio no se guardó: revíselo y vuelva a tocar «Guardar y usar».');
      return null;
    }
    await recargar();
    const actual = presupuesto.value;
    if (fallo.value || !actual || !secciones.value.length) return null;
    return { id: actual.id, mensaje: resumenDeAprobacion(actual, secciones.value, hayAMedias()) };
  };
}

/** «Guardar y usar» (aprobar) y eliminar el borrador, cada uno con su resumen antes de hacerlo. */
export function usarAccionesDePresupuesto(aprobacion: Aprobacion) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const preparando = ref(false);
  const resumir = usarResumen(aprobacion);

  async function confirmarYAprobar(): Promise<void> {
    const resumen = await resumir();
    if (!resumen) return;
    const titulo = 'Guardar y usar el presupuesto';
    const confirmado = await avisos.confirmar({ titulo, mensaje: resumen.mensaje, textoConfirmar: 'Guardar y usar' });
    if (!confirmado || !(await enviar(() => apiPresupuestos.aprobar(resumen.id)))) return;
    avisos.exito('El presupuesto quedó en uso.');
    await aprobacion.recargar();
  }

  async function aprobar(): Promise<void> {
    if (preparando.value) return;
    preparando.value = true;
    await confirmarYAprobar().finally(() => (preparando.value = false));
  }

  const ocupado = computed(() => enviando.value || preparando.value);
  return { enviando: ocupado, aprobar, eliminar: usarEliminacion(enviar) };
}
