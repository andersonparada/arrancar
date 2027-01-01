import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiLotes, type Lote } from '../../servicios/lotes.api';

async function mandarAnulacion(loteId: string, motivo: string, yaUsado: Ref<string | null>) {
  try {
    return await apiLotes.anular(loteId, motivo);
  } catch (error) {
    if (error instanceof ErrorApi && error.codigo === 'producto_ya_usado') yaUsado.value = error.message;
    throw error;
  }
}

/** La ficha de un lote y su anulación. */
export function usarFichaDeLote(loteId: string) {
  const obtener = () => apiLotes.obtener(loteId);
  const { datos: registro, cargando } = usarCarga<Lote | null>(obtener, null, 'No se pudo traer el lote.');
  const { enviando, errores, enviar } = usarFormulario();
  const avisos = usarAvisos();
  const anulando = ref(false);
  const motivo = ref('');
  /** Ya se usó algo de lo que salió: la ventana lo dice y ofrece anotar el ajuste. */
  const yaUsado = ref<string | null>(null);

  async function anular(): Promise<void> {
    if (!motivo.value.trim()) {
      errores.value = { motivo: 'Escriba por qué lo anula.' };
      return;
    }
    yaUsado.value = null;
    const anulado = await enviar(async () => {
      const respuesta = await mandarAnulacion(loteId, motivo.value.trim(), yaUsado);
      registro.value = respuesta.orden;
      respuesta.avisos.forEach((aviso) => avisos.info(aviso));
    });
    if (!anulado) return;
    anulando.value = false;
    avisos.exito('Lote anulado.');
  }

  return { registro, cargando, anulando, motivo, yaUsado, enviando, errores, anular };
}
