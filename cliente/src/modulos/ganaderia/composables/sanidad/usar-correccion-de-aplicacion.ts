import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiAplicaciones, type Aplicacion } from '../../servicios/aplicaciones.api';

type Enviar = ReturnType<typeof usarFormulario>['enviar'];

/** Eliminar una aplicación anotada por error (las que no descargaron inventario), después de decir cuál es. */
function usarEliminacion(recargar: () => Promise<void>, enviar: Enviar, consecuencia: string) {
  const avisos = usarAvisos();

  async function eliminar(aplicacion: Aplicacion): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar aplicación',
      mensaje:
        `¿Eliminar la aplicación de ${aplicacion.productoNombre} del ${formatearFecha(aplicacion.fecha)}? ` +
        `Es para una que se anotó por error: ${consecuencia}`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiAplicaciones.eliminar(aplicacion.id)))) return;
    avisos.exito('Aplicación eliminada.');
    await recargar();
  }

  return { eliminar };
}

/** Anular con motivo una aplicación que descargó inventario. */
function usarAnulacionConMotivo(recargar: () => Promise<void>, enviar: Enviar) {
  const anulando = ref<Aplicacion | null>(null);
  const motivo = ref('');

  async function anular(): Promise<void> {
    const aplicacion = anulando.value;
    if (!aplicacion || !(await enviar(() => apiAplicaciones.anular(aplicacion.id, motivo.value.trim())))) return;
    usarAvisos().exito('Aplicación anulada.');
    anulando.value = null;
    await recargar();
  }

  function pedirAnulacion(aplicacion: Aplicacion): void {
    motivo.value = '';
    anulando.value = aplicacion;
  }

  return { anulando, motivo, anular, pedirAnulacion };
}

/** Eliminar o anular una aplicación mal anotada; al terminar recarga. */
export function usarCorreccionDeAplicacion(recargar: () => Promise<void>, consecuencia: string) {
  const { enviando, errores, enviar } = usarFormulario();
  return {
    erroresDeAnulacion: errores,
    enviandoAnulacion: enviando,
    ...usarEliminacion(recargar, enviar, consecuencia),
    ...usarAnulacionConMotivo(recargar, enviar),
  };
}
