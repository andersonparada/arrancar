import { type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRecetas, type Receta } from '../../servicios/recetas.api';
import { confirmacionDeCambio, confirmacionDeEliminar, CONFIRMAR_CAMBIO_DE_FORMA } from './confirmaciones';

/** Eliminar, con su confirmación, y volver a la lista. */
function usarEliminacion(registro: Ref<Receta | null>) {
  const { enviar } = usarFormulario();
  const avisos = usarAvisos();
  const router = useRouter();

  return async function eliminar(): Promise<void> {
    const { id } = registro.value!;
    if (!(await avisos.confirmar(confirmacionDeEliminar(registro.value!)))) return;
    if (!(await enviar(() => apiRecetas.eliminar(id)))) return;
    avisos.exito('Receta eliminada.');
    await router.push({ name: 'produccion.recetas' });
  };
}

/** Cambiar la forma, inactivar, reactivar y eliminar una receta, con su confirmación. */
export function usarAccionesDeReceta(registro: Ref<Receta | null>) {
  const { enviando, enviar } = usarFormulario();
  const avisos = usarAvisos();
  const router = useRouter();

  async function cambiarForma(): Promise<void> {
    if (!(await avisos.confirmar(CONFIRMAR_CAMBIO_DE_FORMA))) return;
    await enviar(async () => {
      const { receta, avisos: notas } = await apiRecetas.cambiarForma(registro.value!.id);
      notas.forEach((nota) => avisos.info(nota));
      await router.replace({ name: 'produccion.recetas.ficha', params: { recetaId: receta.id } });
      registro.value = receta;
    });
  }

  async function cambiarEstado(): Promise<void> {
    const { id, activa } = registro.value!;
    if (!(await avisos.confirmar(confirmacionDeCambio(registro.value!)))) return;
    await enviar(async () => {
      const receta = await apiRecetas.cambiarEstado(id, !activa);
      registro.value = receta;
      receta.avisos?.forEach((aviso) => avisos.info(aviso));
    });
  }

  return { enviando, cambiarForma, cambiarEstado, eliminar: usarEliminacion(registro) };
}
