import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiLotes, type Lote } from '../../servicios/lotes.api';

/** La ficha de un lote y su anulación. */
export function usarFichaDeLote(loteId: string) {
  const obtener = () => apiLotes.obtener(loteId);
  const { datos: registro, cargando } = usarCarga<Lote | null>(obtener, null, 'No se pudo traer el lote.');
  const { enviando, errores, enviar } = usarFormulario();
  const avisos = usarAvisos();
  const anulando = ref(false);
  const motivo = ref('');

  async function anular(): Promise<void> {
    if (!motivo.value.trim()) {
      errores.value = { motivo: 'Escriba por qué lo anula.' };
      return;
    }
    const anulado = await enviar(async () => {
      const respuesta = await apiLotes.anular(loteId, motivo.value.trim());
      registro.value = respuesta.orden;
      respuesta.avisos.forEach((aviso) => avisos.info(aviso));
    });
    if (!anulado) return;
    anulando.value = false;
    avisos.exito('Lote anulado.');
  }

  return { registro, cargando, anulando, motivo, enviando, errores, anular };
}
