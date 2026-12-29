import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAutorizaciones } from '../servicios/autorizaciones.api';
import {
  apiVentas,
  type DatosParaAnularVenta,
  type DevolucionPedida,
  type MercaderiaDeAnulacion,
  type Venta,
} from '../servicios/ventas.api';
import type { CausaDeAnulacionDeFactura } from '../servicios/tipos-de-venta-con-factura';
import { solicitarAceptacion } from './aceptacion-de-devolucion';
import { aceptacionDeLaVenta } from './anulacion-de-venta';
import type { Credenciales } from './usar-cobro';
import { hashDeLaOperacion } from './hash-de-autorizacion';
import { reclasificacionDe } from './mercaderia-de-anulacion';
import { mensajeDeAnulacion } from './factura-electronica/anulacion-certificada';
import { usarSoporteDeMerma } from './usar-soporte-de-merma';

export interface DatosDeLaAnulacion extends Credenciales {
  motivo: string;
  /** Solo en la venta con factura. */
  causa?: CausaDeAnulacionDeFactura;
  fechaDeAnulacionSat?: string | null;
  /** `null` si la venta no lleva mercadería. */
  mercaderia: MercaderiaDeAnulacion | null;
  devolucion: DevolucionPedida;
  /** Quien responde por el turno de donde sale el dinero. */
  aceptacion: Credenciales;
}

/** La causa de la anulación de una venta con factura; una de control no lleva nada. */
const facturaDe = ({ causa, fechaDeAnulacionSat }: DatosDeLaAnulacion) =>
  causa ? { causa, fechaDeAnulacionSat: fechaDeAnulacionSat ?? null } : {};

/**
 * Lo que se autoriza: en la venta sin caja, la anulación tal como se va a hacer (la huella la calcula el servidor); en
 * las demás, la huella de la venta y su total.
 */
async function autorizacionDe(origen: Venta, previos: DatosParaAnularVenta, datos: DatosDeLaAnulacion) {
  const { usuario, contrasena, motivo, mercaderia, devolucion } = datos;
  const factura = facturaDe(datos);
  const comun = { accion: 'anular_venta' as const, cajaId: origen.cajaId, usuario, contrasena };
  if (previos.esDirecta) {
    const anulacionDeVenta = { ventaId: origen.id, motivo: motivo.trim(), mercaderia, devolucion, ...factura };
    return apiAutorizaciones.solicitar({ ...comun, monto: origen.total, anulacionDeVenta });
  }
  const operacion = { ...comun, referencia: origen.id, monto: origen.total };
  const reclasificacion = reclasificacionDe(mercaderia);
  const hashDeOperacion = await hashDeLaOperacion({ ...operacion, reclasificacion, causa: factura.causa });
  return apiAutorizaciones.solicitar({ ...comun, monto: origen.total, hashDeOperacion, delPasado: previos.delPasado });
}

/** Pide la autorización (y la aceptación del turno), ligadas a esta venta, y con ellas anula. */
async function anularConAutorizacion(origen: Venta, previos: DatosParaAnularVenta, datos: DatosDeLaAnulacion) {
  const { motivo, mercaderia, devolucion } = datos;
  const { autorizacionId, autoaprobada } = await autorizacionDe(origen, previos, datos);
  const pedida = aceptacionDeLaVenta(previos, origen);
  const autorizacionDeDevolucionId = pedida ? await solicitarAceptacion(pedida, datos.aceptacion) : null;
  const anulacion = {
    ...{ motivo: motivo.trim(), autorizacionId, mercaderia, devolucion, autorizacionDeDevolucionId },
    ...facturaDe(datos),
  };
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
 * Anular una venta de control o con factura (§4.8): primero la autorización de otra persona, ligada a esa venta, y luego la anulación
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
      avisos.exito(mensajeDeAnulacion(resultado.venta, resultado.autoaprobada));
    });
    if (anulada) abierta.value = false;
  }

  return { abierta, previos, anulando: formulario.enviando, errores: formulario.errores, soporte, anular };
}
