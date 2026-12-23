import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAutorizaciones } from '../servicios/autorizaciones.api';
import { apiVentas, type DatosParaAnularVenta, type MercaderiaDeAnulacion, type Venta } from '../servicios/ventas.api';
import { solicitarAceptacion } from './aceptacion-de-devolucion';
import { aceptacionDeLaVenta } from './anulacion-de-venta';
import type { Credenciales } from './usar-cobro';
import { hashDeLaOperacion } from './hash-de-autorizacion';
import { reclasificacionDe } from './mercaderia-de-anulacion';
import { usarSoporteDeMerma } from './usar-soporte-de-merma';

export interface DatosDeLaAnulacion extends Credenciales {
  motivo: string;
  /** `null` si la venta no lleva mercadería. */
  mercaderia: MercaderiaDeAnulacion | null;
  devolucion: { referencia: string | null; recibio: string | null };
  /** Quien responde por el turno de donde sale el dinero. */
  aceptacion: Credenciales;
}

/** Pide la autorización (y la aceptación del turno), ligadas a esta venta, y con ellas anula. */
async function anularConAutorizacion(origen: Venta, previos: DatosParaAnularVenta, datos: DatosDeLaAnulacion) {
  const { usuario, contrasena, motivo, mercaderia, devolucion } = datos;
  const operacion = {
    accion: 'anular_venta' as const,
    cajaId: origen.cajaId,
    referencia: origen.id,
    monto: origen.total,
    reclasificacion: reclasificacionDe(datos.mercaderia),
  };
  const { autorizacionId, autoaprobada } = await apiAutorizaciones.solicitar({
    ...operacion,
    usuario,
    contrasena,
    hashDeOperacion: await hashDeLaOperacion(operacion),
    delPasado: previos.delPasado,
  });
  const pedida = aceptacionDeLaVenta(previos, origen);
  const autorizacionDeDevolucionId = pedida ? await solicitarAceptacion(pedida, datos.aceptacion) : null;
  const anulacion = { motivo: motivo.trim(), autorizacionId, mercaderia, devolucion, autorizacionDeDevolucionId };
  return { venta: await apiVentas.anular(origen.id, anulacion), autoaprobada };
}

/** Lo que el servidor dice antes de pedir el motivo y las credenciales; se vuelve a leer cada vez que se abre. */
function usarDatosPrevios(venta: Ref<Venta | null>, abierta: Ref<boolean>) {
  const previos = ref<DatosParaAnularVenta | null>(null);
  watch(abierta, async (esta) => {
    previos.value = null;
    if (!esta || !venta.value) return;
    previos.value = await apiVentas.datosParaAnular(venta.value.id).catch((error: unknown) => {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo revisar la venta.');
      abierta.value = false;
      return null;
    });
  });
  return previos;
}

/**
 * Anular una venta de control (§4.8): primero la autorización de otra persona, ligada a esa venta, y luego la anulación
 * con su motivo. La venta anulada queda con su número y su marca.
 */
export function usarAnulacionDeVenta(venta: Ref<Venta | null>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const abierta = ref(false);
  const soporte = usarSoporteDeMerma();
  watch(abierta, soporte.quitar);
  const previos = usarDatosPrevios(venta, abierta);

  async function anular(datos: DatosDeLaAnulacion): Promise<void> {
    const origen = venta.value;
    if (!origen || !previos.value) return;
    const anulada = await formulario.enviar(async () => {
      const resultado = await anularConAutorizacion(origen, previos.value!, datos);
      venta.value = resultado.venta;
      avisos.exito(resultado.autoaprobada ? 'Venta anulada. Quedó autoaprobada por usted.' : 'Venta anulada.');
    });
    if (anulada) abierta.value = false;
  }

  return { abierta, previos, anulando: formulario.enviando, errores: formulario.errores, soporte, anular };
}
