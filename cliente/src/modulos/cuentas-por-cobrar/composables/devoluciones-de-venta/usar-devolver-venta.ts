import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiDevolucionesDeVenta,
  type DatosParaDevolver,
  type DevolucionDeVenta,
  type DevolucionPedidaDeVenta,
} from '../../servicios/devoluciones-de-venta.api';
import { apiVentas, type Venta } from '../../servicios/ventas.api';
import { solicitarAceptacion } from '../aceptacion-de-devolucion';
import { fechaDeHoy } from '../reglas-de-acciones';
import { usarSoporteDeMerma } from '../usar-soporte-de-merma';
import { conAutorizacion, usarAutorizacion, type Autorizacion } from '../usar-autorizacion';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { dejarAvisosDeLaDevolucion } from './avisos-de-la-devolucion';
import { todoLoPorDevolver, vuelveTodaLaVenta } from './cuentas-de-devolucion';
import { responsableQueAcepta } from './dinero-de-la-devolucion';
import {
  devolucionPedida,
  edicionInicial,
  repartoDeLaEdicion,
  resumenDeLaDevolucion,
  type EdicionDeLaDevolucion,
} from './edicion-de-devolucion-de-venta';
import { erroresDeLaDevolucion } from './errores-de-la-devolucion';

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
      const datos = await apiDevolucionesDeVenta.datos(ventaId).catch((error: unknown) => {
        motivoDelRechazo.value = error instanceof Error ? error.message : 'No se pudo revisar la venta.';
        throw error;
      });
      edicion.value = edicionInicial(datos, { hoy: fechaDeHoy(), tipoDeLaFactura: venta.factura?.tipoDte });
      return { venta, datos };
    },
    null,
    'No se puede devolver de esta venta.',
  );
  return { ...carga, edicion, motivoDelRechazo };
}

interface Envio extends Preparada {
  edicion: EdicionDeLaDevolucion;
  pedido: DevolucionPedidaDeVenta;
  resumen: string;
}

/** La aceptación de quien responde por el turno, si el dinero sale del turno de otra persona. */
function aceptacionDe({ datos, venta, edicion, pedido }: Envio, usuarioId: string | undefined) {
  const reparto = repartoDeLaEdicion(datos, edicion);
  const turno = responsableQueAcepta(datos, reparto, usuarioId);
  if (!turno || !pedido.medioId) return Promise.resolve(null);
  const salidas = [{ medioId: pedido.medioId, monto: centavosATexto(reparto.entregado) }];
  return solicitarAceptacion(
    { cajaId: venta.cajaId, turnoId: turno.id, documentoId: venta.id, salidas },
    { usuario: edicion.usuarioDelTurno, contrasena: edicion.contrasenaDelTurno },
  );
}

/** Registra; si el servidor pide otra persona, la solicita y repite con su autorización. */
async function registrar(autorizacion: Autorizacion, envio: Envio, usuarioId: string | undefined) {
  const { venta, pedido, resumen } = envio;
  const autorizacionDeAceptacionId = await aceptacionDe(envio, usuarioId);
  const creada = await conAutorizacion(
    (autorizacionId) =>
      apiDevolucionesDeVenta.registrar(venta.id, { ...pedido, autorizacionId, autorizacionDeAceptacionId }),
    () =>
      autorizacion.pedir({
        ...{ cajaId: venta.cajaId, accion: 'devolver_venta', monto: null, resumen: 'registrar esta devolución' },
        ...{ detalle: resumen, devolucionDeVenta: { ...pedido, ventaId: venta.id } },
      }),
  );
  dejarAvisosDeLaDevolucion(creada.id, creada.avisos);
  return creada;
}

/** Muestra lo que va a pasar; nulo si la persona se arrepiente. */
async function confirmarDevolucion(
  avisos: ReturnType<typeof usarAvisos>,
  preparada: Preparada,
  { edicion, claves }: { edicion: EdicionDeLaDevolucion; claves: Parameters<typeof devolucionPedida>[2] },
): Promise<Envio | null> {
  const resumen = resumenDeLaDevolucion(preparada.datos, edicion);
  const pedido = devolucionPedida(preparada.datos, edicion, claves);
  const opciones = { titulo: 'Confirmar la devolución', mensaje: resumen, textoConfirmar: 'Devolver' };
  return (await avisos.confirmar(opciones)) ? { ...preparada, edicion, pedido, resumen } : null;
}

/** Revisa, confirma y registra; los errores del servidor vuelven a su campo. */
function usarEnvio(preparacion: ReturnType<typeof usarPreparacion>) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const autorizacion = usarAutorizacion();
  const soporte = usarSoporteDeMerma();
  const { enviando, errores, enviar } = usarFormulario();
  /** Una sola clave por pantalla: reintentar lo mismo no devuelve dos veces. */
  const clave = crypto.randomUUID();

  async function devolver(): Promise<DevolucionDeVenta | null> {
    const { datos: preparada, edicion } = preparacion;
    if (!preparada.value || !edicion.value) return null;
    errores.value = erroresDeLaDevolucion(preparada.value.datos, edicion.value);
    if (Object.keys(errores.value).length > 0) return null;
    const soporteArchivoId = soporte.archivo.value?.archivoId ?? null;
    const claves = { claveDeIdempotencia: clave, soporteArchivoId };
    const envio = await confirmarDevolucion(avisos, preparada.value, { edicion: edicion.value, claves });
    if (!envio) return null;
    let creada: DevolucionDeVenta | null = null;
    await enviar(async () => (creada = await registrar(autorizacion, envio, sesion.usuario?.id)));
    return creada;
  }

  return { autorizacion, soporte, enviando, errores, devolver };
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
