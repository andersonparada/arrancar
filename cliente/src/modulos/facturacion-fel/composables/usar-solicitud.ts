import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiSolicitudes, type Solicitud, type SolicitudConHistorial } from '../servicios/solicitudes.api';
import {
  enBase64,
  problemasDeLaResolucion,
  resolucionVacia,
  type EdicionDeResolucion,
} from './resolucion-de-solicitud';

const CONFIRMACION_DE_REENVIO = {
  mensaje:
    'Se enviará de nuevo con la misma referencia. Hágalo solo si ya la buscó en el portal y no está: si sí había salido, podrían quedar dos facturas.',
  peligroso: true,
};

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

interface Pasos {
  ventana: ReturnType<typeof usarVentana>;
  revisar: (conXml: boolean) => string | null | undefined;
  terminar: (accion: () => Promise<void>, hecho: string) => Promise<void>;
}

/** «Sí salió» y «no salió». */
function resolver({ ventana: { abierta, archivo }, revisar, terminar }: Pasos) {
  const avisos = usarAvisos();

  async function subirXml(): Promise<void> {
    const motivo = revisar(true);
    if (motivo === undefined) return;
    const { id } = abierta.value!;
    const subir = async () =>
      apiSolicitudes.subirXml(id, { xml: enBase64(await archivo.value!.arrayBuffer()), motivo });
    await terminar(subir, 'Quedó certificada con el XML que usted trajo.');
  }

  async function reenviar(): Promise<void> {
    const motivo = revisar(false);
    if (motivo === undefined || !(await avisos.confirmar(CONFIRMACION_DE_REENVIO))) return;
    const { id } = abierta.value!;
    await terminar(() => apiSolicitudes.reenviar(id, motivo), 'Se enviará de nuevo.');
  }

  return { subirXml, reenviar };
}

/** La ventana de una factura: qué pasó y, si le toca a quien mira, resolverla. */
export function usarSolicitud(alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const ventana = usarVentana();
  const { abierta, edicion } = ventana;
  const { enviando, errores, enviar } = usarFormulario();

  /** @returns el motivo que viaja, o `undefined` si algo falta y ya quedó señalado. */
  function revisar(conXml: boolean): string | null | undefined {
    const obligatorio = abierta.value?.puede.resolver === 'usted_con_motivo';
    errores.value = problemasDeLaResolucion(edicion.value, { obligatorio, conXml });
    return Object.keys(errores.value).length ? undefined : edicion.value.motivo.trim() || null;
  }

  async function terminar(accion: () => Promise<void>, hecho: string): Promise<void> {
    if (!(await enviar(accion))) return;
    ventana.cerrar();
    avisos.exito(hecho);
    await alCambiar();
  }

  const resoluciones = resolver({ ventana, revisar, terminar });
  const abrir = (una: Solicitud) => ((errores.value = {}), ventana.abrir(una));
  return { ...ventana, abrir, errores, enviando, ...resoluciones };
}
