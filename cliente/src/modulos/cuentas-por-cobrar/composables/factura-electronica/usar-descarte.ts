import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { descarteVacio, erroresDelDescarte, type EdicionDeDescarte } from './descartes';

interface Opciones {
  preguntaPorBodega?: boolean;
  descartar: (edicion: EdicionDeDescarte) => Promise<void>;
  alDescartar: () => Promise<void>;
}

/** La ventana de «No la voy a repetir»: valida, descarta y vuelve a leer. */
export function usarDescarte({ preguntaPorBodega = false, descartar, alDescartar }: Opciones) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const abierta = ref(false);
  const edicion = ref(descarteVacio());
  const faltas = ref<Record<string, string>>({});

  function abrir(): void {
    edicion.value = descarteVacio();
    faltas.value = {};
    abierta.value = true;
  }

  async function guardar(): Promise<void> {
    faltas.value = erroresDelDescarte(edicion.value, preguntaPorBodega);
    if (Object.keys(faltas.value).length > 0) return;
    await formulario.enviar(async () => {
      await descartar(edicion.value);
      abierta.value = false;
      avisos.exito('Listo: ya no pide atención.');
    });
    // También si no salió: otra persona pudo atenderlo y el botón ya no debe seguir a la vista.
    await alDescartar();
  }

  return { abierta, edicion, faltas, abrir, guardar, enviando: formulario.enviando };
}
