import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRecepciones, type Recepcion } from '../../servicios/recepciones.api';

/** Lo que ha llegado de una orden, y anular un recibo mal anotado. */
export function usarRecepcionesDeLaOrden(ordenId: string, alCambiar: () => void) {
  const puedeVer = usarSesion().puede('compras.recepciones.ver');
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const anulando = ref<Recepcion | null>(null);
  const { datos: recepciones, cargar } = usarCarga<Recepcion[]>(
    async () => (puedeVer ? await apiRecepciones.deLaOrden(ordenId) : []),
    [],
    'No se pudo abrir lo que ha llegado.',
  );

  async function anular(motivo: string): Promise<void> {
    const recepcion = anulando.value;
    if (!recepcion) return;
    if (!(await enviar(() => apiRecepciones.anular(recepcion.id, motivo)))) return;
    anulando.value = null;
    avisos.exito('Recibo anulado.');
    await cargar();
    alCambiar();
  }

  return { recepciones, anulando, anular, enviando, errores };
}
