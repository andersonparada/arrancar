import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDteEmitidos, type DteEmitido } from '../../servicios/dte-emitidos.api';
import { enGrupos, FILAS_POR_SOLICITUD } from './datos-de-la-bandeja';
import {
  edicionDeCompletarVacia,
  hayAlgoQueCompletar,
  notaPorCompletar,
  peticionDeCompletar,
  type EdicionDeCompletar,
} from './datos-de-completar';
import { usarFacturasDeLaNota } from './usar-facturas-de-la-nota';

/** Lo escogido en la ventana y las filas a las que se aplica. Al abrir, todo vuelve a empezar. */
function usarEstadoDeCompletar(limpiarErrores: () => void) {
  const edicion = ref(edicionDeCompletarVacia());
  const filas = ref<DteEmitido[]>([]);
  const facturas = usarFacturasDeLaNota(
    () => edicion.value.documentoAfectadoId,
    () => edicion.value.clienteId,
  );
  /** Se marcó una sola nota: la ventana ofrece buscar la factura que corrige. */
  const esNota = ref(false);

  async function abrir(marcadas: DteEmitido[]): Promise<void> {
    filas.value = marcadas;
    edicion.value = { ...edicionDeCompletarVacia(), abierta: true };
    limpiarErrores();
    const nota = notaPorCompletar(marcadas);
    esNota.value = nota !== null;
    await facturas.abrir(nota);
  }

  const cerrar = (): void => {
    edicion.value.abierta = false;
  };

  return { edicion, filas, facturas, esNota, abrir, cerrar };
}

/** Completa de a 500 (el tope del servidor); cada grupo que se guarda se refleja en la lista aunque otro falle. */
async function completarPorGrupos(
  ids: string[],
  edicion: EdicionDeCompletar,
  alCompletar: (filas: DteEmitido[]) => void,
): Promise<void> {
  for (const grupo of enGrupos(ids, FILAS_POR_SOLICITUD)) {
    alCompletar((await apiDteEmitidos.completar(peticionDeCompletar(grupo, edicion))).elementos);
  }
}

/** La ventana «Completar»: lo escogido se aplica a todas las filas marcadas, y lo vacío no toca nada. */
export function usarCompletarFilas(alCompletar: (filas: DteEmitido[]) => void) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const estado = usarEstadoDeCompletar(() => (errores.value = {}));

  async function guardar(): Promise<void> {
    if (!hayAlgoQueCompletar(estado.edicion.value)) {
      errores.value = { general: 'Escoja al menos un dato para completar.' };
      return;
    }
    const ids = estado.filas.value.map(({ id }) => id);
    const guardado = await enviar(() => completarPorGrupos(ids, estado.edicion.value, alCompletar));
    if (!guardado) return;
    avisos.exito(ids.length === 1 ? 'Se completó el DTE.' : `Se completaron ${ids.length} DTE.`);
    estado.cerrar();
  }

  return { ...estado, errores, enviando, cantidad: computed(() => estado.filas.value.length), guardar };
}
