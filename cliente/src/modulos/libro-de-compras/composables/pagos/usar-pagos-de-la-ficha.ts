import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import { apiPagos, type PagoDeCompra, type PagosDeUnDocumento } from '../../servicios/pagos.api';
import { retencionesPorImpuesto, type DatosDeLaFactura } from './datos-de-la-factura';
import { cuerpoDeAclarar, datosDelPago } from './edicion-de-pago';
import { usarModulosDelPago, usarOpcionesDePago } from './usar-opciones-de-pago';
import {
  abrirVentana,
  esDevolucion,
  exitoDeLaVentana,
  fechaDeLaConsulta,
  pendientesDeLaVentana,
  ventanaCerrada,
  type AccionDePago,
  type VentanaDePago,
} from './ventana-de-pago';

type Ficha = () => FichaDeDocumento | null;

/** Los pagos de la factura; `null` si ese documento no los lleva (otro destino, nota o respaldo de recibos). */
function usarPagos(ficha: Ficha) {
  const pagos = ref<PagosDeUnDocumento | null>(null);
  async function cargar(): Promise<void> {
    const actual = ficha();
    if (actual?.destino !== 'libro-de-compras' || actual.tipo === 'nota_de_credito') {
      pagos.value = null;
      return;
    }
    const respuesta = await apiPagos.consultar(actual.id).catch(() => null);
    if (ficha()?.id === actual.id) pagos.value = respuesta;
  }
  watch(() => [ficha()?.id, ficha()?.estado], cargar, { immediate: true });
  return { pagos, cargar };
}

function enviarAccion(documentoId: string, ventana: VentanaDePago, retenidos: DatosDeLaFactura['retenciones']) {
  const { accion, pago, edicion, motivo } = ventana;
  const datos = () =>
    datosDelPago(
      edicion,
      retenidos.map((r) => r.impuesto),
    );
  if (accion === 'quitar') return apiPagos.quitar(pago!.id, motivo.trim());
  if (accion === 'aclarar') return apiPagos.aclarar(pago!.id, cuerpoDeAclarar(edicion, motivo));
  if (accion === 'corregir') {
    const aMano = ventana.salidaAManoAnulada === 'si' ? { salidaAManoAnulada: true as const } : {};
    return apiPagos.corregir(pago!.id, { datos: datos(), motivo: motivo.trim(), ...aMano });
  }
  return apiPagos.anotar(documentoId, accion === 'devolvio' ? 'devolucion' : 'pago', datos());
}

function factura(actual: FichaDeDocumento, ventana: VentanaDePago, saldo: number): DatosDeLaFactura {
  const { pago, accion } = ventana;
  return {
    neto: accion === 'corregir' && pago ? Number(pago.monto) - Number(pago.retencionNoPracticada) : saldo,
    retenciones: retencionesPorImpuesto(actual.retenciones),
    moneda: actual.moneda,
    fechaEmision: actual.fechaEmision,
  };
}

interface Envio {
  ficha: Ficha;
  ventana: { value: VentanaDePago };
  datos: () => DatosDeLaFactura | undefined;
  alGuardar: () => Promise<void>;
}

function usarEnvio({ ficha, ventana, datos, alGuardar }: Envio) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();

  async function guardar(): Promise<void> {
    const actual = ficha();
    if (!actual) return;
    const exito = exitoDeLaVentana(ventana.value);
    const enviado = await formulario.enviar(async () => {
      const respuesta = await enviarAccion(actual.id, ventana.value, datos()?.retenciones ?? []);
      respuesta.avisos.forEach((aviso) => avisos.info(aviso));
    });
    if (!enviado) return;
    ventana.value.abierta = false;
    avisos.exito(exito);
    await alGuardar();
  }
  return { ...formulario, guardar };
}

/** Las opciones del pago para la ventana abierta, con el movimiento que el pago corregido ya tiene. */
function usarOpcionesDeLaVentana(ventana: { value: VentanaDePago }, ficha: Ficha, conPagos: () => boolean) {
  const opciones = usarOpcionesDePago(() => ventana.value.abierta || conPagos(), {
    sentido: () => (!ventana.value.abierta || esDevolucion(ventana.value) ? 'devolucion' : 'pago'),
    fecha: () => fechaDeLaConsulta(ventana.value),
    proveedorId: () => ficha()?.proveedorId,
  });
  return computed(() => ({ ...opciones.value, yaTiene: ventana.value.pago?.movimiento }));
}

/** El estado de pago de la ficha y la ventana de «Ya se pagó», aclarar, corregir, quitar y devolver. */
export function usarPagosDeLaFicha(ficha: Ficha, refrescarLaFicha: () => Promise<void>) {
  const { conBancos, conVentas } = usarModulosDelPago();
  const { pagos, cargar } = usarPagos(ficha);
  const ventana = ref(ventanaCerrada());
  const datos = computed(() => {
    const actual = ficha();
    return actual && pagos.value ? factura(actual, ventana.value, Number(pagos.value.saldo)) : undefined;
  });
  // El pago cambia también lo que la factura deja hacer (p. ej. ya no se puede eliminar).
  const alGuardar = async () => void (await Promise.all([cargar(), refrescarLaFicha()]));
  const envio = usarEnvio({ ficha, ventana, datos: () => datos.value, alGuardar });
  const opciones = usarOpcionesDeLaVentana(ventana, ficha, () => !!pagos.value?.pagos.length);
  const abrir = (accion: AccionDePago, pago: PagoDeCompra | null = null): void => {
    const actual = ficha();
    const retenciones = retencionesPorImpuesto(actual?.retenciones ?? []);
    ventana.value = abrirVentana(accion, pago, { retenciones, fechaEmision: actual?.fechaEmision.slice(0, 10) });
    envio.errores.value = {};
  };
  const pendientes = computed(() => {
    const retenidos = datos.value?.retenciones.map((r) => r.impuesto);
    const guardado = opciones.value.dineroGuardado;
    return pendientesDeLaVentana(ventana.value, { conBancos, conVentas, retenidos, guardado });
  });
  return { pagos, ventana, datos, opciones, pendientes, abrir, cargar, ...envio };
}

export type PagosDeLaFicha = ReturnType<typeof usarPagosDeLaFicha>;
