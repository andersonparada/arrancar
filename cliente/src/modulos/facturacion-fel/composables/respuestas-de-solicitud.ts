/** Lo que se contesta de una solicitud abierta: «sí salió», «sí se anuló» o «no». */
import type { Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiSolicitudes, type SolicitudConHistorial } from '../servicios/solicitudes.api';
import { enBase64, type Adjunto } from './resolucion-de-solicitud';

const CONFIRMACION_DE_REENVIO = {
  mensaje:
    'Se enviará de nuevo con la misma referencia. Hágalo solo si ya la buscó en el portal y no está: si sí había salido, podrían quedar dos facturas.',
  peligroso: true,
};

const CONFIRMACION_DE_OTRA_ANULACION = {
  mensaje:
    'Se volverá a pedir la anulación al certificador. Hágalo solo si ya buscó la factura en el portal y sigue vigente.',
  peligroso: true,
};

const CONFIRMACION_DE_ANULADA = {
  titulo: 'Confirmar que se anuló',
  mensaje: 'La venta se anulará con su dinero y su mercadería, como se autorizó al pedirla. No se puede deshacer.',
  textoConfirmar: 'Sí se anuló',
  peligroso: true,
};

interface Pasos {
  abierta: Ref<SolicitudConHistorial | null>;
  archivo: Ref<File | null>;
  revisar: (adjunto?: Adjunto) => string | null | undefined;
  terminar: (accion: () => Promise<void>, hecho: string) => Promise<void>;
}

const enTexto = async (archivo: File) => enBase64(await archivo.arrayBuffer());

function subirElXml({ abierta, archivo, revisar, terminar }: Pasos) {
  return async (): Promise<void> => {
    const motivo = revisar('xml');
    if (motivo === undefined) return;
    const { id } = abierta.value!;
    const subir = async () => apiSolicitudes.subirXml(id, { xml: await enTexto(archivo.value!), motivo });
    await terminar(subir, 'Quedó certificada con el XML que usted trajo.');
  };
}

function confirmarQueSeAnulo({ abierta, archivo, revisar, terminar }: Pasos) {
  const avisos = usarAvisos();
  return async (): Promise<void> => {
    const motivo = revisar('constancia');
    if (motivo === undefined || !(await avisos.confirmar(CONFIRMACION_DE_ANULADA))) return;
    const { id } = abierta.value!;
    const confirmar = async () => {
      const elegido = archivo.value!;
      const datos = { constancia: await enTexto(elegido), nombre: elegido.name.slice(-120), motivo };
      return apiSolicitudes.confirmarAnulacion(id, datos);
    };
    await terminar(confirmar, 'Quedó anulada con la constancia.');
  };
}

function enviarDeNuevo({ abierta, revisar, terminar }: Pasos) {
  const avisos = usarAvisos();
  return async (): Promise<void> => {
    const motivo = revisar();
    const anulacion = abierta.value?.operacion === 'anular';
    const confirmacion = anulacion ? CONFIRMACION_DE_OTRA_ANULACION : CONFIRMACION_DE_REENVIO;
    if (motivo === undefined || !(await avisos.confirmar(confirmacion))) return;
    const { id } = abierta.value!;
    await terminar(() => apiSolicitudes.reenviar(id, motivo), 'Se enviará de nuevo.');
  };
}

function bajarLaConstancia({ abierta }: Pasos) {
  const avisos = usarAvisos();
  return async (): Promise<void> => {
    try {
      guardarArchivo(await apiSolicitudes.descargarConstancia(abierta.value!.id));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo bajar la constancia.');
    }
  };
}

export const respuestasDe = (pasos: Pasos) => ({
  subirXml: subirElXml(pasos),
  confirmarAnulacion: confirmarQueSeAnulo(pasos),
  reenviar: enviarDeNuevo(pasos),
  bajarConstancia: bajarLaConstancia(pasos),
});
