/** Confirmar y registrar una devolución: la aceptación del turno, la segunda persona y lo que responde el servidor. */
import type { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import {
  apiDevolucionesDeVenta,
  type DevolucionDeVenta,
  type DevolucionPedidaDeVenta,
} from '../../servicios/devoluciones-de-venta.api';
import { solicitarAceptacion } from '../aceptacion-de-devolucion';
import { conAutorizacion, type Autorizacion } from '../usar-autorizacion';
import { dejarAvisosDeLaDevolucion } from './avisos-de-la-devolucion';
import { prologoDeLaConfirmacion, textoDelBotonDeDevolver } from './devolucion-certificada';
import { responsableQueAcepta } from './dinero-de-la-devolucion';
import {
  devolucionPedida,
  repartoDeLaEdicion,
  resumenDeLaDevolucion,
  type EdicionDeLaDevolucion,
} from './edicion-de-devolucion-de-venta';
import type { Preparada } from './usar-devolver-venta';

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

/** Lo que quedó hecho: la devolución, o nada todavía porque se pidió la nota. */
interface Registrada {
  devolucion: DevolucionDeVenta | null;
  avisos: string[];
}

/** Con certificador la nota la pide el sistema y la respuesta puede no traer devolución. */
async function alServidor({ datos, venta }: Envio, pedido: DevolucionPedidaDeVenta): Promise<Registrada> {
  if (!datos.certificador) {
    const devolucion = await apiDevolucionesDeVenta.registrar(venta.id, pedido);
    return { devolucion, avisos: devolucion.avisos ?? [] };
  }
  const { devolucion, avisos } = await apiDevolucionesDeVenta.registrarConCertificador(venta.id, pedido);
  return { devolucion, avisos: [...(devolucion?.avisos ?? []), ...avisos] };
}

/** Registra; si el servidor pide otra persona, la solicita y repite con su autorización. */
export async function registrar(autorizacion: Autorizacion, envio: Envio, usuarioId: string | undefined) {
  const { venta, pedido, resumen } = envio;
  const autorizacionDeAceptacionId = await aceptacionDe(envio, usuarioId);
  const hecha = await conAutorizacion(
    (autorizacionId) => alServidor(envio, { ...pedido, autorizacionId, autorizacionDeAceptacionId }),
    () =>
      autorizacion.pedir({
        ...{ cajaId: venta.cajaId, accion: 'devolver_venta', monto: null, resumen: 'registrar esta devolución' },
        ...{ detalle: resumen, devolucionDeVenta: { ...pedido, ventaId: venta.id } },
      }),
  );
  if (hecha.devolucion) dejarAvisosDeLaDevolucion(hecha.devolucion.id, hecha.avisos);
  return hecha;
}

/** Muestra lo que va a pasar; nulo si la persona se arrepiente. */
export async function confirmarDevolucion(
  avisos: ReturnType<typeof usarAvisos>,
  preparada: Preparada,
  { edicion, claves }: { edicion: EdicionDeLaDevolucion; claves: Parameters<typeof devolucionPedida>[2] },
): Promise<Envio | null> {
  const resumen = prologoDeLaConfirmacion(preparada.datos) + resumenDeLaDevolucion(preparada.datos, edicion);
  const pedido = devolucionPedida(preparada.datos, edicion, claves);
  const textoConfirmar = textoDelBotonDeDevolver(preparada.datos);
  const opciones = { titulo: 'Confirmar la devolución', mensaje: resumen, textoConfirmar };
  return (await avisos.confirmar(opciones)) ? { ...preparada, edicion, pedido, resumen } : null;
}
