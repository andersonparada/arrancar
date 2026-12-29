import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiDevolucionesDeVenta,
  type DatosParaDevolver,
  type DevolucionDeVenta,
} from '../../servicios/devoluciones-de-venta.api';
import { apiVentas, type Venta } from '../../servicios/ventas.api';
import { fechaDeHoy } from '../reglas-de-acciones';
import { usarSoporteDeMerma } from '../usar-soporte-de-merma';
import { usarAutorizacion } from '../usar-autorizacion';
import { todoLoPorDevolver, vuelveTodaLaVenta } from './cuentas-de-devolucion';
import { conLoDeLaNota } from './devolucion-certificada';
import { edicionInicial, repartoDeLaEdicion, type EdicionDeLaDevolucion } from './edicion-de-devolucion-de-venta';
import { confirmarDevolucion, registrar } from './enviar-la-devolucion';
import { erroresDeLaDevolucion } from './errores-de-la-devolucion';
import { usarClienteDelSaldo } from './usar-cliente-del-saldo';

export interface Preparada {
  datos: DatosParaDevolver;
  venta: Venta;
}

/** Trae la venta y lo que de ella se puede devolver, y deja la pantalla lista para escribir. */
function usarPreparacion(ventaId: string) {
  const edicion = ref<EdicionDeLaDevolucion | null>(null);
  const motivoDelRechazo = ref('');
  const carga = usarCarga<Preparada | null>(
    async () => {
      const venta = await apiVentas.obtener(ventaId);
      const leidos = await apiDevolucionesDeVenta.datos(ventaId).catch((error: unknown) => {
        motivoDelRechazo.value = error instanceof Error ? error.message : 'No se pudo revisar la venta.';
        throw error;
      });
      const datos = conLoDeLaNota(leidos);
      edicion.value = edicionInicial(datos, { hoy: fechaDeHoy(), tipoDeLaFactura: venta.factura?.tipoDte });
      return { venta, datos };
    },
    null,
    'No se puede devolver de esta venta.',
  );
  return { ...carga, edicion, motivoDelRechazo };
}

type Avisos = ReturnType<typeof usarAvisos>;

/** Registra; si solo se pidió la nota, lo dice aquí porque no hay constancia a la que ir. */
async function registrarYAvisar(
  { autorizacion, avisos }: { autorizacion: ReturnType<typeof usarAutorizacion>; avisos: Avisos },
  envio: Parameters<typeof registrar>[1],
  usuarioId: string | undefined,
): Promise<DevolucionDeVenta | 'pedida'> {
  const { devolucion, avisos: deLaRespuesta } = await registrar(autorizacion, envio, usuarioId);
  if (devolucion) return devolucion;
  deLaRespuesta.forEach((aviso) => avisos.info(aviso));
  avisos.exito('Se pidió la nota de crédito. La venta cambia cuando la SAT la certifique.');
  return 'pedida';
}

/** Revisa, confirma y registra; los errores del servidor vuelven a su campo. */
function usarEnvio(preparacion: ReturnType<typeof usarPreparacion>) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const autorizacion = usarAutorizacion();
  const soporte = usarSoporteDeMerma();
  const busqueda = usarClienteDelSaldo();
  const { enviando, errores, enviar } = usarFormulario();
  /** Una sola clave por pantalla: reintentar lo mismo no devuelve dos veces. */
  const clave = crypto.randomUUID();

  /** La devolución hecha, `pedida` si solo se pidió la nota, o nulo si no pasó nada. */
  async function devolver(): Promise<DevolucionDeVenta | 'pedida' | null> {
    const { datos: preparada, edicion } = preparacion;
    if (!preparada.value || !edicion.value) return null;
    errores.value = erroresDeLaDevolucion(preparada.value.datos, edicion.value);
    if (Object.keys(errores.value).length > 0) return null;
    const soporteArchivoId = soporte.archivo.value?.archivoId ?? null;
    const claves = { claveDeIdempotencia: clave, soporteArchivoId };
    const envio = await confirmarDevolucion(avisos, preparada.value, { edicion: edicion.value, claves });
    if (!envio) return null;
    let creada: DevolucionDeVenta | 'pedida' | null = null;
    const usuarioId = sesion.usuario?.id;
    await enviar(async () => (creada = await registrarYAvisar({ autorizacion, avisos }, envio, usuarioId)));
    return creada;
  }

  return { autorizacion, soporte, busqueda, enviando, errores, devolver };
}

/** La pantalla de devolver: lo escrito, lo que se calcula de ello y el envío. */
export function usarDevolverVenta(ventaId: string) {
  const preparacion = usarPreparacion(ventaId);
  const { datos: preparada, edicion } = preparacion;
  const datos = computed(() => preparada.value?.datos ?? null);
  const reparto = computed(() => (datos.value ? repartoDeLaEdicion(datos.value, edicion.value!) : null));
  const todaLaVenta = computed(() => !!datos.value && vuelveTodaLaVenta(datos.value, edicion.value!));

  function devolverTodo(): void {
    if (datos.value) Object.assign(edicion.value!, todoLoPorDevolver(datos.value));
  }

  return { ...preparacion, ...usarEnvio(preparacion), preparada, reparto, todaLaVenta, devolverTodo };
}
