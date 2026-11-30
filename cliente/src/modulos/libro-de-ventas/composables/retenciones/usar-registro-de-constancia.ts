import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { quitarErrorAlCambiar, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConstancias } from '../../servicios/constancias.api';
import type { RetencionRecibida } from '../../servicios/retenciones.api';
import { VENTANA_DE_CONSTANCIA } from '../../textos-de-retenciones';
import {
  datosDeConstancia,
  diferenciaDeLaConstancia,
  edicionDeConstanciaAbierta,
  edicionDeConstanciaVacia,
  erroresDeConstancia,
  esPeriodoDeclarado,
  sumaDeLasRetenciones,
  type EdicionDeConstancia,
} from './edicion-de-constancia';

/** Sube el archivo si lo hay; si falla, la constancia ya quedó guardada y se avisa cómo seguir. */
async function subirElArchivo(id: string, archivo: File | null): Promise<void> {
  if (!archivo) return;
  try {
    await apiConstancias.subirArchivo(id, archivo);
  } catch {
    usarAvisos().error(VENTANA_DE_CONSTANCIA.archivoNoSubio);
  }
}

interface Guardada {
  id: string;
  avisos: string[];
}

async function registrar(edicion: Ref<EdicionDeConstancia>): Promise<Guardada> {
  try {
    const { resultado, avisos } = await apiConstancias.registrar(datosDeConstancia(edicion.value));
    return { id: resultado.id, avisos };
  } catch (error) {
    if (esPeriodoDeclarado(error)) edicion.value.eligePeriodo = true;
    throw error;
  }
}

/** La ventana y sus errores: abrir con lo marcado y quitar cada error al corregirlo. */
function usarVentana(errores: Ref<Record<string, string>>) {
  const edicion = ref<EdicionDeConstancia>(edicionDeConstanciaVacia());
  for (const campo of ['numero', 'fecha', 'total', 'archivo'] as const) {
    quitarErrorAlCambiar(errores, campo, () => edicion.value[campo]);
  }
  return {
    edicion,
    abrir: (retenciones: readonly RetencionRecibida[]): void => {
      edicion.value = edicionDeConstanciaAbierta(retenciones);
      errores.value = {};
    },
    cerrar: (): void => {
      edicion.value.abierta = false;
    },
  };
}

/**
 * La ventana de registrar una constancia con las retenciones marcadas. Si el mes de la constancia ya está
 * declarado, ofrece escoger otro período con su motivo en vez de dejar al usuario sin salida.
 */
export function usarRegistroDeConstancia(alTerminar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const { edicion, abrir, cerrar } = usarVentana(errores);

  async function guardar(): Promise<void> {
    errores.value = erroresDeConstancia(edicion.value);
    if (Object.keys(errores.value).length > 0) return;
    const guardada: { valor?: Guardada } = {};
    const bien = await enviar(async () => {
      guardada.valor = await registrar(edicion);
    });
    if (!bien || !guardada.valor) return;
    const { id, avisos } = guardada.valor;
    cerrar();
    usarAvisos().exito(VENTANA_DE_CONSTANCIA.exito);
    avisos.forEach((aviso) => usarAvisos().info(aviso));
    await subirElArchivo(id, edicion.value.archivo);
    await alTerminar();
  }

  const abierta = computed(() => edicion.value.abierta);
  const diferencia = computed(() => diferenciaDeLaConstancia(edicion.value));
  const suma = computed(() => sumaDeLasRetenciones(edicion.value));
  return { edicion, enviando, errores, abrir, cerrar, guardar, abierta, diferencia, suma };
}
