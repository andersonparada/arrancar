import { computed, ref, watch, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { sinAviso, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { PDF_O_FOTO, problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import { apiCorrecciones, type Correccion, type PosibilidadDeCorregir } from '../../servicios/correcciones.api';
import { apiLotes, type Lote } from '../../servicios/lotes.api';
import {
  datosDeCorreccion,
  edicionNueva,
  faltaParaPedir,
  filasDe,
  type EdicionDeCorreccion,
} from './edicion-de-correccion';

/** La foto elegida, ya revisada: lo que no sirve se dice antes de enviar nada. */
function usarFoto() {
  const avisos = usarAvisos();
  const boleta = ref<File | null>(null);
  function elegirBoleta(archivo: File | null): void {
    const problema = archivo && problemaDelDocumento(archivo, PDF_O_FOTO);
    if (problema) return avisos.error(problema);
    boleta.value = archivo;
  }
  return { boleta, elegirBoleta };
}

/** A dónde se va con la corrección ya pedida; la foto se sube después porque necesita el número de la corrección. */
function usarDespuesDePedir(boleta: Ref<File | null>) {
  const avisos = usarAvisos();
  const router = useRouter();
  const veCorrecciones = usarSesion().puede('produccion.correcciones-de-peso.ver');
  return async ({ id, ordenId }: Correccion): Promise<void> => {
    avisos.exito('Corrección pedida. Falta que la aprueben.');
    try {
      if (boleta.value) await apiCorrecciones.subirBoleta(id, boleta.value);
    } catch (error) {
      avisos.error(`La corrección quedó pedida, pero la foto no subió: ${(error as Error).message}`);
    }
    await router.replace(
      veCorrecciones
        ? { name: 'produccion.correcciones.ficha', params: { correccionId: id } }
        : { name: 'produccion.lotes.ficha', params: { ordenId } },
    );
  };
}

/** Envía la solicitud; si el servidor no la admite, su mensaje se queda a la vista. */
function usarEnvio(ordenId: string, edicion: Ref<EdicionDeCorreccion>) {
  const clave = crypto.randomUUID();
  const rechazo = ref('');
  async function mandar(): Promise<Correccion> {
    try {
      return await apiCorrecciones.pedir(ordenId, datosDeCorreccion(edicion.value, clave));
    } catch (error) {
      rechazo.value = (error as Error).message;
      throw error;
    }
  }
  return { rechazo, mandar };
}

function usarLotePorCorregir(ordenId: string) {
  const obtener = () => apiLotes.obtener(ordenId);
  const { datos: lote, cargando } = usarCarga<Lote | null>(obtener, null, 'No se pudo traer el lote.');
  const edicion = ref<EdicionDeCorreccion>(edicionNueva());
  watch(lote, (traido) => (edicion.value = { ...edicion.value, filas: filasDe(traido?.productos ?? []) }));
  const puedeCorregirse = computed(() => lote.value?.estado === 'terminada' && edicion.value.filas.length > 0);
  return { lote, cargando, edicion, puedeCorregirse };
}

/** Antes de llenar nada: si hoy no se puede (por ejemplo, porque conviene anular el lote), se dice. */
function usarPosibilidad(ordenId: string) {
  const obtener = () => apiCorrecciones.posibilidad(ordenId);
  const { datos: posibilidad, cargando: revisando } = usarCarga<PosibilidadDeCorregir | null>(
    obtener,
    null,
    'No se pudo revisar si el lote se puede corregir.',
  );
  return { posibilidad, revisando };
}

/** Pedir que se corrija el peso de un lote: se escribe solo lo que estaba mal. */
export function usarPedirCorreccion(ordenId: string) {
  const delLote = usarLotePorCorregir(ordenId);
  const { edicion } = delLote;
  const { enviando, errores, enviar } = usarFormulario();
  const { boleta, elegirBoleta } = usarFoto();
  const despues = usarDespuesDePedir(boleta);
  const { rechazo, mandar } = usarEnvio(ordenId, edicion);
  watch(edicion, () => (errores.value = sinAviso({})), { deep: true });

  async function pedir(): Promise<void> {
    if (enviando.value) return;
    rechazo.value = '';
    const faltas = faltaParaPedir(edicion.value);
    if (Object.keys(faltas).length) {
      errores.value = faltas;
      return;
    }
    await enviar(async () => despues(await mandar()));
  }

  return { ...delLote, ...usarPosibilidad(ordenId), errores, enviando, rechazo, boleta, elegirBoleta, pedir };
}
