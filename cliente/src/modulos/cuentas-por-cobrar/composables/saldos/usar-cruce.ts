import { computed, ref, watch, type Ref } from 'vue';
import { apiSaldos } from '../../servicios/saldos.api';
import type { SaldoDeDocumento } from '../../servicios/tipos-de-aplicaciones';
import type { ReciboConSaldo } from '../../servicios/tipos-de-saldos';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import { erroresDeCruce, montoDelCruce, type EdicionDeCruce } from './edicion-de-recibo';

/** Al elegir la factura se propone lo que alcanza. */
function proponerElMonto(
  edicion: Ref<EdicionDeCruce>,
  recibo: Ref<ReciboConSaldo | null>,
  facturas: Ref<SaldoDeDocumento[]>,
): void {
  watch(
    () => edicion.value.cargoId,
    (id) => {
      const factura = facturas.value.find((otra) => otra.id === id);
      if (recibo.value && factura) edicion.value.monto = montoDelCruce(recibo.value, factura);
    },
  );
}

/** Pagar con un recibo una factura del otro tipo (control o fiscal): pide factura, monto y motivo. */
export function usarCruce(cargos: Ref<SaldoDeDocumento[]>, alTerminar: () => Promise<unknown>) {
  const recibo = ref<ReciboConSaldo | null>(null);
  const facturas = computed(() => cargos.value.filter(({ deControl }) => deControl !== recibo.value?.deControl));
  const ventana = usarVentanaDeAccion<EdicionDeCruce, unknown>({
    inicial: () => ({ cargoId: null, monto: '', motivo: '' }),
    validar: (edicion) => erroresDeCruce(edicion, recibo.value!, facturas.value),
    enviar: ({ cargoId, monto, motivo }) =>
      apiSaldos.cruzar(recibo.value!.cobroId, { cargoId: cargoId!, monto: monto.trim(), motivo: motivo.trim() }),
    exito: 'Cruce registrado.',
    alTerminar,
  });
  proponerElMonto(ventana.edicion, recibo, facturas);
  const pedir = (elegido: ReciboConSaldo): void => {
    recibo.value = elegido;
    ventana.abrir();
  };
  const hayPara = (de: ReciboConSaldo): boolean => cargos.value.some(({ deControl }) => deControl !== de.deControl);
  return { ...ventana, recibo, facturas, pedir, hayPara };
}

export type Cruce = ReturnType<typeof usarCruce>;
