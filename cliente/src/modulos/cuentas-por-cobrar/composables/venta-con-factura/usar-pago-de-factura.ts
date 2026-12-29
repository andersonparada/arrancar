import { computed, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { MedioDelMostrador } from '../../servicios/mostrador.api';
import { mediosParaCobrar, pagosPedidos } from '../edicion-de-cobro';
import { usarPagosDeLaVenta } from '../ventas/usar-pagos-de-la-venta';
import { avisoDeSoloEfectivo, haySoloEfectivo, mediosDeLaVenta } from '../solo-efectivo';
import type { CondicionDeVenta } from '../../servicios/ventas.api';
import { motivoSinCondicion } from './condiciones-de-factura';
import { esCambiaria, montoQueSigueAlTotal, type FacturaEnEdicion } from './edicion-de-factura';

/** Si la condición elegida deja de ofrecerse, pasa a la primera. */
function seguirLaCondicion(factura: Ref<FacturaEnEdicion>, condiciones: Ref<{ valor: CondicionDeVenta }[]>): void {
  watch(condiciones, (ofrecidas) => {
    const [primera] = ofrecidas;
    if (primera && !ofrecidas.some((c) => c.valor === factura.value.condicion)) factura.value.condicion = primera.valor;
  });
}

/**
 * Qué condiciones puede ofrecer quien registra: fiar pide su función y su permiso, la cambiaria no es de contado y en
 * la venta directa con la caja encendida no se recibe dinero.
 */
function usarCondiciones(factura: Ref<FacturaEnEdicion>, esDirecta: () => boolean) {
  const sesion = usarSesion();
  const credito = () => ({
    creditoEncendido: sesion.config('cuentas-por-cobrar.funciones.credito', false),
    puedeFiar: sesion.puede('cuentas-por-cobrar.ventas.credito'),
  });
  const condiciones = computed(() => {
    const puedeFiar = credito().creditoEncendido && credito().puedeFiar;
    const recibeDinero = !(esDirecta() && sesion.config('cuentas-por-cobrar.funciones.caja', false));
    return [
      { valor: 'contado' as const, texto: 'De contado', ofrecida: recibeDinero && !esCambiaria(factura.value.tipoDte) },
      { valor: 'credito' as const, texto: 'Al crédito', ofrecida: puedeFiar },
      { valor: 'mixto' as const, texto: 'Mixta (abona una parte)', ofrecida: puedeFiar && recibeDinero },
    ].filter((condicion) => condicion.ofrecida);
  });
  seguirLaCondicion(factura, condiciones);
  const sinSalida = computed(() =>
    condiciones.value.length > 0
      ? null
      : motivoSinCondicion({ cambiaria: esCambiaria(factura.value.tipoDte), ...credito() }),
  );
  return { condiciones, sinSalida };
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

/** Con Bancos, la venta directa solo recibe efectivo: se filtran los medios y se dice cómo cobrar lo demás. */
function usarSoloEfectivo(factura: Ref<FacturaEnEdicion>, esDirecta: () => boolean) {
  const sesion = usarSesion();
  const soloEfectivo = computed(() => haySoloEfectivo(esDirecta(), sesion.moduloActivo('bancos')));
  const avisoCon = (condiciones: { valor: CondicionDeVenta }[]) =>
    soloEfectivo.value && factura.value.condicion !== 'credito'
      ? avisoDeSoloEfectivo({
          puedeElegirCredito: condiciones.some(({ valor }) => valor === 'credito'),
          creditoEncendido: sesion.config('cuentas-por-cobrar.funciones.credito', false),
        })
      : null;
  return { soloEfectivo, avisoCon };
}

/** Cómo se paga lo facturado: de contado, al crédito o una parte ahora. */
export function usarPagoDeFactura(
  factura: Ref<FacturaEnEdicion>,
  total: () => number,
  { medios, esDirecta }: { medios: () => MedioDelMostrador[]; esDirecta: () => boolean },
) {
  const { soloEfectivo, avisoCon } = usarSoloEfectivo(factura, esDirecta);
  const paraCobrar = computed(() => mediosDeLaVenta(mediosParaCobrar(medios()), soloEfectivo.value));
  const filas = usarPagosDeLaVenta(() => paraCobrar.value);
  const sinPago = computed(() => factura.value.condicion === 'credito');
  watch([() => factura.value.condicion, paraCobrar], () =>
    filas.reiniciar(factura.value.condicion === 'contado' ? total() : 0),
  );
  seguirElTotal(factura, total, filas);
  const condiciones = usarCondiciones(factura, esDirecta);
  return {
    ...filas,
    medios: paraCobrar,
    ...condiciones,
    avisoDeEfectivo: computed(() => avisoCon(condiciones.condiciones.value)),
    problema: () => problemaDelPago(factura.value.condicion, total(), filas),
    limpiar: () => filas.reiniciar(0),
    pedidos: () => (sinPago.value ? [] : pagosPedidos(filas.pagos.value, paraCobrar.value)),
    pagadoAhora: computed(() => (sinPago.value ? 0 : filas.pagado.value)),
  };
}
