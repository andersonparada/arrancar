import { computed, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { MedioDelMostrador } from '../../servicios/mostrador.api';
import { mediosParaCobrar, pagosPedidos } from '../edicion-de-cobro';
import { usarPagosDeLaVenta } from '../ventas/usar-pagos-de-la-venta';
import type { CondicionDeVenta } from '../../servicios/ventas.api';
import { montoQueSigueAlTotal, type FacturaEnEdicion } from './edicion-de-factura';

/**
 * Qué condiciones puede ofrecer quien registra: fiar pide su función y su permiso, la cambiaria no es de contado y en
 * la venta directa con la caja encendida no se recibe dinero. Si la elegida deja de ofrecerse, pasa a la primera.
 */
function usarCondiciones(factura: Ref<FacturaEnEdicion>, esDirecta: () => boolean) {
  const sesion = usarSesion();
  const condiciones = computed(() => {
    const puedeFiar =
      sesion.config('cuentas-por-cobrar.funciones.credito', false) && sesion.puede('cuentas-por-cobrar.ventas.credito');
    const recibeDinero = !(esDirecta() && sesion.config('cuentas-por-cobrar.funciones.caja', false));
    return [
      { valor: 'contado' as const, texto: 'De contado', ofrecida: recibeDinero && factura.value.tipoDte !== 'FCAM' },
      { valor: 'credito' as const, texto: 'Al crédito', ofrecida: puedeFiar },
      { valor: 'mixto' as const, texto: 'Mixta (abona una parte)', ofrecida: puedeFiar && recibeDinero },
    ].filter((condicion) => condicion.ofrecida);
  });
  watch(condiciones, (ofrecidas) => {
    const [primera] = ofrecidas;
    if (primera && !ofrecidas.some((c) => c.valor === factura.value.condicion)) factura.value.condicion = primera.valor;
  });
  return condiciones;
}

type Filas = ReturnType<typeof usarPagosDeLaVenta>;

/** La única fila de pago de contado sigue al total mientras no se escriba otro monto. */
function seguirElTotal(factura: Ref<FacturaEnEdicion>, total: () => number, filas: Filas): void {
  watch(total, (nuevo, anterior) => {
    const [unico] = filas.pagos.value;
    if (factura.value.condicion !== 'contado' || !unico || filas.pagos.value.length > 1) return;
    const monto = montoQueSigueAlTotal(unico.monto, anterior, nuevo);
    if (monto !== null) unico.monto = monto;
  });
}

/** Qué corregir del pago según la condición; `null` si está bien. */
function problemaDelPago(condicion: CondicionDeVenta, total: number, filas: Filas): string | null {
  if (condicion === 'credito') return null;
  const pagado = filas.pagado.value;
  if (condicion === 'contado' && pagado !== total) return 'De contado, los pagos deben sumar el total de la factura.';
  if (condicion === 'mixto' && (pagado <= 0 || pagado >= total)) {
    return 'Mixta: lo que abona ahora debe ser mayor que cero y menor que el total.';
  }
  return filas.problema();
}

/** Cómo se paga lo facturado: de contado, al crédito o una parte ahora. */
export function usarPagoDeFactura(
  factura: Ref<FacturaEnEdicion>,
  total: () => number,
  { medios, esDirecta }: { medios: () => MedioDelMostrador[]; esDirecta: () => boolean },
) {
  const paraCobrar = computed(() => mediosParaCobrar(medios()));
  const filas = usarPagosDeLaVenta(() => paraCobrar.value);
  const sinPago = computed(() => factura.value.condicion === 'credito');
  watch([() => factura.value.condicion, paraCobrar], () =>
    filas.reiniciar(factura.value.condicion === 'contado' ? total() : 0),
  );
  seguirElTotal(factura, total, filas);
  return {
    ...filas,
    medios: paraCobrar,
    condiciones: usarCondiciones(factura, esDirecta),
    problema: () => problemaDelPago(factura.value.condicion, total(), filas),
    pedidos: () => (sinPago.value ? [] : pagosPedidos(filas.pagos.value, paraCobrar.value)),
    pagadoAhora: computed(() => (sinPago.value ? 0 : filas.pagado.value)),
  };
}
