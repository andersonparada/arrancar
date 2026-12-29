import { onUnmounted, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConexiones, type Conexion } from '../servicios/conexiones.api';
import { apiSolicitudes } from '../servicios/solicitudes.api';
import { resultadoDeLaPrueba, type ResultadoDeLaPrueba } from './factura-de-prueba';

const CADA = 2_000;
const VECES = 10;

/** Mira cómo quedó hasta que contesta, se cumple el tiempo o se cierra la ventana. */
function usarSeguimiento(resultado: Ref<ResultadoDeLaPrueba | null>) {
  let vuelta = 0;
  const detener = () => void vuelta++;

  async function seguir(solicitudId: string): Promise<void> {
    const mia = ++vuelta;
    for (let vez = 0; vez < VECES && mia === vuelta; vez++) {
      await new Promise((resolver) => setTimeout(resolver, CADA));
      const solicitud = await apiSolicitudes.obtener(solicitudId).catch(() => null);
      if (mia !== vuelta || !solicitud) return;
      resultado.value = resultadoDeLaPrueba(solicitud);
      if (resultado.value.terminado) return;
    }
  }

  onUnmounted(detener);
  return { seguir, detener };
}

function usarVentanaDePrueba(alAbrir: () => void) {
  const conexion = ref<Conexion | null>(null);
  const resultado = ref<ResultadoDeLaPrueba | null>(null);
  const seguimiento = usarSeguimiento(resultado);

  function abrir(una: Conexion): void {
    conexion.value = una;
    resultado.value = null;
    alAbrir();
  }

  function cerrar(): void {
    seguimiento.detener();
    conexion.value = null;
  }

  return { conexion, resultado, seguimiento, abrir, cerrar };
}

interface Envio {
  ventana: ReturnType<typeof usarVentanaDePrueba>;
  establecimiento: Ref<number | ''>;
  enviar: (accion: () => Promise<unknown>) => Promise<boolean>;
}

function usarEnvio({ ventana: { conexion, resultado, seguimiento }, establecimiento, enviar }: Envio) {
  const sesion = usarSesion();

  return async function mandar(): Promise<void> {
    let solicitudId = '';
    const hecho = await enviar(async () => {
      const respuesta = await apiConexiones.enviarFacturaDePrueba(conexion.value!.id, Number(establecimiento.value));
      solicitudId = respuesta.solicitudId;
    });
    if (!hecho) return;
    resultado.value = resultadoDeLaPrueba(null);
    if (sesion.puede('facturacion-fel.solicitudes.ver')) await seguimiento.seguir(solicitudId);
  };
}

/** «Enviar factura de prueba»: se envía y se mira hasta 20 segundos qué contestó el certificador. */
export function usarFacturaDePrueba() {
  const establecimiento = ref<number | ''>(1);
  const { enviando, errores, enviar } = usarFormulario();
  const ventana = usarVentanaDePrueba(() => (errores.value = {}));
  const mandar = usarEnvio({ ventana, establecimiento, enviar });
  const { conexion, resultado, abrir, cerrar } = ventana;
  return { conexion, establecimiento, resultado, enviando, errores, abrir, cerrar, mandar };
}
