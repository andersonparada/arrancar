import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiDevolucionesDeVenta, type DevolucionDeVenta } from '../../servicios/devoluciones-de-venta.api';
import type { CausaDeAnulacionDeFactura } from '../../servicios/tipos-de-venta-con-factura';
import { apiVentas, type Venta } from '../../servicios/ventas.api';
import { hashDeLaOperacion } from '../hash-de-autorizacion';
import { conAutorizacion, usarAutorizacion, type Autorizacion } from '../usar-autorizacion';
import { olvidarAvisosDeLaDevolucion } from './avisos-de-la-devolucion';

export interface AnulacionEscrita {
  motivo: string;
  /** Solo si la venta tiene factura. */
  causa: CausaDeAnulacionDeFactura | null;
  fechaDeAnulacionSat: string | null;
}

interface PorAnular {
  devolucion: DevolucionDeVenta;
  venta: Venta;
  escrita: AnulacionEscrita;
}

/** Siempre la autoriza alguien: la huella liga la autorización a esta devolución y a su causa. */
function anularConAutorizacion(autorizacion: Autorizacion, { devolucion, venta, escrita }: PorAnular) {
  const operacion = {
    ...{ accion: 'anular_devolucion_de_venta' as const, cajaId: venta.cajaId },
    ...{ referencia: devolucion.id, monto: devolucion.total, causa: escrita.causa },
  };
  const anulacion = { motivo: escrita.motivo.trim(), ...(escrita.causa && { causa: escrita.causa }) };
  return conAutorizacion(
    (autorizacionId) =>
      apiDevolucionesDeVenta.anular(devolucion.id, {
        ...anulacion,
        ...(escrita.causa && { fechaDeAnulacionSat: escrita.fechaDeAnulacionSat }),
        ...(autorizacionId && { autorizacionId }),
      }),
    async () =>
      autorizacion.pedir({
        ...{ cajaId: venta.cajaId, accion: 'anular_devolucion_de_venta', monto: devolucion.total },
        hashDeOperacion: await hashDeLaOperacion(operacion),
        resumen: `anular la devolución de ${formatearMonto(devolucion.total)}`,
      }),
  );
}

/** La devolución con la venta de donde salió. */
function usarDevolucionConSuVenta(devolucionId: string) {
  const venta = ref<Venta | null>(null);
  const { datos: devolucion, cargando } = usarCarga<DevolucionDeVenta | null>(
    async () => {
      const leida = await apiDevolucionesDeVenta.obtener(devolucionId);
      venta.value = await apiVentas.obtener(leida.ventaId);
      return leida;
    },
    null,
    'No se pudo abrir la devolución.',
  );
  return { devolucion, venta, cargando };
}

/** La constancia de una devolución y su anulación. */
export function usarFichaDeDevolucion(devolucionId: string) {
  const avisos = usarAvisos();
  const autorizacion = usarAutorizacion();
  const { devolucion, venta, cargando } = usarDevolucionConSuVenta(devolucionId);
  const { enviando, errores, enviar } = usarFormulario();
  const abierta = ref(false);

  async function anular(escrita: AnulacionEscrita): Promise<void> {
    if (!devolucion.value || !venta.value) return;
    const porAnular = { devolucion: devolucion.value, venta: venta.value, escrita };
    const hecha = await enviar(async () => {
      devolucion.value = await anularConAutorizacion(autorizacion, porAnular);
      olvidarAvisosDeLaDevolucion(devolucionId);
      avisos.exito(['Devolución anulada.', ...(devolucion.value.avisos ?? [])].join(' '));
    });
    if (hecha) abierta.value = false;
  }

  return { devolucion, venta, cargando, abierta, enviando, errores, autorizacion, anular };
}
