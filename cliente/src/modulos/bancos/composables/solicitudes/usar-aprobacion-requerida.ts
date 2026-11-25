import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { DatosDeSolicitud } from '../../servicios/solicitudes.api';
import { apiSolicitudes } from '../../servicios/solicitudes.api';
import { detallesDeAprobacion, type DetallesDeAprobacion } from './edicion-de-solicitud';
import { textoDelEnvio } from './textos-del-envio';

interface Entrada {
  /** La ventana: se cierra al enviar la solicitud, y si cambia algo la aprobación pedida deja de valer. */
  edicion: Ref<{ abierta: boolean }>;
  /** El `enviar` del formulario (reparte los errores por campo); sirve para registrar y para solicitar. */
  enviar: (accion: () => Promise<unknown>) => Promise<boolean>;
  /** Los datos de la solicitud o el motivo por el que no puede hacerse. */
  datos: () => DatosDeSolicitud | { motivo: string };
  alTerminar: () => Promise<void>;
}

/** Registra con `accion`; `true` solo si quedó registrado (no si pidió aprobación ni si falló). */
async function registrarConAprobacion(
  enviar: Entrada['enviar'],
  requerida: Ref<DetallesDeAprobacion | null>,
  accion: () => Promise<unknown>,
): Promise<boolean> {
  requerida.value = null;
  const guardado = await enviar(async () => {
    try {
      await accion();
    } catch (error) {
      const detalles = detallesDeAprobacion(error);
      if (!detalles) throw error;
      requerida.value = detalles;
    }
  });
  return guardado && requerida.value === null;
}

/**
 * El flujo del 409 `requiere_aprobacion` de cualquiera de las tres ventanas: al registrar, si el servidor dice que el
 * pago necesita aprobación, la ventana no se cierra ni muestra un error: ofrece «Enviar como solicitud» con los mismos
 * datos. Cualquier cambio en la ventana vuelve a pedir la validación normal (el monto o el beneficiario pudieron
 * cambiar el nivel).
 */
export function usarAprobacionRequerida({ edicion, enviar, datos, alTerminar }: Entrada) {
  const avisos = usarAvisos();
  const requerida = ref<DetallesDeAprobacion | null>(null);

  watch(edicion, () => (requerida.value = null), { deep: true });

  const registrar = (accion: () => Promise<unknown>) => registrarConAprobacion(enviar, requerida, accion);

  async function solicitar(): Promise<void> {
    const pedido = datos();
    if ('motivo' in pedido) return avisos.error(pedido.motivo);
    let enviada: Awaited<ReturnType<typeof apiSolicitudes.solicitar>> | null = null;
    const listo = await enviar(async () => {
      enviada = await apiSolicitudes.solicitar(pedido);
    });
    if (!listo || !enviada) return;
    const solicitud = enviada as Awaited<ReturnType<typeof apiSolicitudes.solicitar>>;
    avisos.exito(textoDelEnvio(solicitud));
    solicitud.avisos.forEach((aviso) => avisos.info(aviso.mensaje));
    edicion.value.abierta = false;
    await alTerminar();
  }

  return { requerida, registrar, solicitar };
}
