import { inject, provide, ref, watch, type InjectionKey, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import { apiCuentasBancarias } from '../../servicios/cuentas-bancarias.api';

const MONEDA_DE_LA_CUENTA: InjectionKey<Readonly<Ref<string>>> = Symbol('monedaDeLaCuenta');

/**
 * Una pantalla de una sola cuenta (estado de cuenta, conciliación) comparte la moneda de su cuenta con todos los
 * componentes de abajo, sin pasarla de uno en uno: cada uno la lee con `usarMonedaDeLaCuenta`.
 */
export function proveerMonedaDeLaCuenta(moneda: Readonly<Ref<string>>): void {
  provide(MONEDA_DE_LA_CUENTA, moneda);
}

/** La moneda de la cuenta de la pantalla; quetzales si ninguna pantalla la proveyó. */
export const usarMonedaDeLaCuenta = (): Readonly<Ref<string>> => inject(MONEDA_DE_LA_CUENTA, ref(MONEDA_BASE));

/**
 * Para una pantalla que solo conoce el id de la cuenta (la conciliación): pide la cuenta, provee su moneda y, si no
 * se pudo saber, lo dice en vez de mostrar quetzales por error.
 */
export function proveerMonedaDeLaCuentaConId(cuentaId: () => string | null): Ref<string> {
  const moneda = ref(MONEDA_BASE);
  const avisos = usarAvisos();
  proveerMonedaDeLaCuenta(moneda);
  watch(
    cuentaId,
    async (id) => {
      if (!id) return;
      try {
        moneda.value = (await apiCuentasBancarias.obtener(id)).moneda;
      } catch {
        avisos.error(
          'No se pudo saber la moneda de la cuenta: los montos podrían verse en quetzales. Recargue la página.',
        );
      }
    },
    { immediate: true },
  );
  return moneda;
}
