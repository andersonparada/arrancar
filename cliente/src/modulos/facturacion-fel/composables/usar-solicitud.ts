import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiSolicitudes, type Solicitud, type SolicitudConHistorial } from '../servicios/solicitudes.api';
import { respuestasDe } from './respuestas-de-solicitud';
import {
  problemasDeLaResolucion,
  resolucionVacia,
  type Adjunto,
  type EdicionDeResolucion,
} from './resolucion-de-solicitud';

/** Lo abierto en la ventana y lo que se escribe en ella. */
function usarVentana() {
  const avisos = usarAvisos();
  const abierta = ref<SolicitudConHistorial | null>(null);
  const edicion = ref<EdicionDeResolucion>(resolucionVacia());
  const archivo = ref<File | null>(null);

  async function abrir(una: Solicitud): Promise<void> {
    edicion.value = resolucionVacia();
    archivo.value = null;
    try {
      abierta.value = await apiSolicitudes.obtener(una.id);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo abrir la factura.');
    }
  }

  function elegir(elegido: File | null): void {
    archivo.value = elegido;
    edicion.value = { ...edicion.value, archivo: elegido };
  }

  const cerrar = () => (abierta.value = null);
  return { abierta, edicion, archivo, abrir, elegir, cerrar };
}

/** La ventana de una factura: qué pasó y, si le toca a quien mira, resolverla. */
export function usarSolicitud(alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const ventana = usarVentana();
  const { abierta, edicion } = ventana;
  const { enviando, errores, enviar } = usarFormulario();

  /** @returns el motivo que viaja, o `undefined` si algo falta y ya quedó señalado. */
  function revisar(adjunto?: Adjunto): string | null | undefined {
    const obligatorio = abierta.value?.puede.resolver === 'usted_con_motivo';
    const anulacion = abierta.value?.operacion === 'anular';
    errores.value = problemasDeLaResolucion(edicion.value, { obligatorio, adjunto, anulacion });
    return Object.keys(errores.value).length ? undefined : edicion.value.motivo.trim() || null;
  }

  async function terminar(accion: () => Promise<void>, hecho: string): Promise<void> {
    if (!(await enviar(accion))) return;
    ventana.cerrar();
    avisos.exito(hecho);
    await alCambiar();
  }

  const resoluciones = respuestasDe({ abierta, archivo: ventana.archivo, revisar, terminar });
  const abrir = (una: Solicitud) => ((errores.value = {}), ventana.abrir(una));
  return { ...ventana, abrir, errores, enviando, ...resoluciones };
}
