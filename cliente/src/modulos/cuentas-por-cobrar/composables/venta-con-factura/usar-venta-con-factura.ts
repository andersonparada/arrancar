import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarAvisoAlSalir } from '@/modulos/core/composables/usar-aviso-al-salir';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiVentas } from '../../servicios/ventas.api';
import { usarCobro } from '../usar-cobro';
import { usarClienteDeLaVenta } from '../ventas/usar-cliente-de-la-venta';
import { problemaDeLaFactura, resumenDelRegistro, ventaConFactura } from './edicion-de-factura';
import { dejarAvisosDeLaVenta } from './avisos-de-la-factura';
import { usarDatosDeFactura } from './usar-datos-de-factura';
import { usarLineasDeFactura } from './usar-lineas-de-factura';
import { usarPagoDeFactura } from './usar-pago-de-factura';

/** Lo que se está escribiendo: la factura, el cliente, los renglones y el pago. */
function usarFormularioDeFactura() {
  const datos = usarDatosDeFactura();
  const lineas = usarLineasDeFactura(() => datos.catalogo.datos.value.productos, datos.lectura.existencias);
  const cliente = usarClienteDeLaVenta(() => datos.factura.value.condicion !== 'contado');
  const pago = usarPagoDeFactura(datos.factura, () => lineas.totales.value.total, {
    medios: () => datos.catalogo.datos.value.medios,
    esDirecta: () => datos.puesto.esDirecta.value,
  });
  const problema = computed(
    () =>
      problemaDeLaFactura({
        factura: datos.factura.value,
        lineas: lineas.lineas.value,
        carrito: lineas.carrito.value,
        conCliente: !!cliente.clienteId.value,
      }) ??
      lineas.sinConcepto.value ??
      lineas.problemaDeLotes.value ??
      pago.problema(),
  );
  return { ...datos, lineas, cliente, pago, problema };
}

type Formulario = ReturnType<typeof usarFormularioDeFactura>;

/** El envío reutiliza el cobro del mostrador: misma clave al reintentar y las mismas autorizaciones. */
function usarEnvio({ puesto, factura, lineas }: Formulario) {
  const rechazo = ref<string | null>(null);
  const cobro = usarCobro({
    cajaId: () => puesto.cajaId.value,
    formaId: () => null,
    esDirecta: () => puesto.esDirecta.value,
    lineas: () => lineas.carrito.value,
    totales: () => lineas.totales.value,
    huellaExtra: () => JSON.stringify([factura.value, lineas.lineas.value.map((linea) => linea.precio)]),
    enviar: async (venta) => {
      rechazo.value = null;
      try {
        return await apiVentas.registrarConFactura(ventaConFactura(venta, factura.value, lineas.lineas.value));
      } catch (error) {
        rechazo.value = error instanceof Error ? error.message : null;
        throw error;
      }
    },
  });
  return { cobro, rechazo };
}

/** Confirma con el resumen de lo que va a pasar y registra. */
async function confirmarYRegistrar(formulario: Formulario, cobro: ReturnType<typeof usarCobro>): Promise<void> {
  const { factura, lineas, cliente, pago } = formulario;
  const mensaje = resumenDelRegistro({
    factura: factura.value,
    cliente: cliente.cliente.value?.nombre ?? '',
    renglones: lineas.lineas.value.length,
    total: lineas.totales.value.total,
    pagado: pago.pagadoAhora.value,
    enMonto: formatearMonto,
  });
  const pregunta = { titulo: 'Registrar la venta', mensaje, textoConfirmar: 'Registrar' };
  if (!(await usarAvisos().confirmar(pregunta))) return;
  await cobro.cobrar({
    ...{ pagos: pago.pedidos(), motivo: null, motivoTexto: '' },
    clienteId: cliente.clienteId.value,
    condicion: factura.value.condicion,
  });
}

/** La pantalla «Venta con factura»: escribir la factura hecha en otro sistema y registrarla de una vez. */
export function usarVentaConFactura() {
  const formulario = usarFormularioDeFactura();
  const { cobro, rechazo } = usarEnvio(formulario);
  const router = useRouter();

  watch(cobro.venta, async (venta) => {
    if (!venta) return;
    dejarAvisosDeLaVenta(venta.id, venta.avisos);
    usarAvisos().exito('Venta registrada.');
    await router.push({ name: 'cuentas-por-cobrar.venta', params: { ventaId: venta.id } });
  });
  usarAvisoAlSalir(() => !!formulario.factura.value.numero && !cobro.venta.value);

  return {
    ...formulario,
    cobro,
    rechazo,
    registrar: async () => {
      if (!formulario.problema.value && !cobro.cobrando.value) await confirmarYRegistrar(formulario, cobro);
    },
  };
}
