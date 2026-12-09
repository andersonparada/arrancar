import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCobros } from '../../servicios/cobros.api';
import { apiDepositosDeEfectivo } from '../../servicios/depositos-de-efectivo.api';
import type { CobroConDetalle, ReciboDeCobro } from '../../servicios/tipos-de-cobros';
import type { DepositoConRecibos } from '../../servicios/tipos-de-depositos';
import { detalleDeDepositoDelCobro } from '../depositos/ficha-de-deposito';
import { estaPorDepositar } from './lista-de-cobros';

/**
 * El depósito en que quedó el recibo de efectivo (para saber a qué cuenta fue el dinero). Si no se puede traer, la
 * ficha sigue sin ese renglón: el cobro no depende de él.
 */
function usarDepositoDelCobro(cobro: { value: CobroConDetalle | null }) {
  const deposito = ref<DepositoConRecibos | null>(null);
  watch(
    () => cobro.value?.depositoDeEfectivoId ?? null,
    async (depositoId) => {
      deposito.value = null;
      if (depositoId === null) return;
      deposito.value = await apiDepositosDeEfectivo.obtener(depositoId).catch(() => null);
    },
    { immediate: true },
  );
  const renglon = computed(() =>
    cobro.value ? detalleDeDepositoDelCobro(deposito.value, estaPorDepositar(cobro.value)) : null,
  );
  return { deposito, renglon };
}

/** La ficha de un cobro con lo que cubrió. `fallo` distingue «no se pudo traer» de «no existe». */
export function usarFichaDeCobro(id: () => string) {
  const sesion = usarSesion();
  const { datos, cargando, fallo, cargar } = usarCarga<CobroConDetalle | null>(
    () => apiCobros.obtener(id()),
    null,
    'No se pudo traer el cobro.',
  );
  const { deposito, renglon } = usarDepositoDelCobro(datos);
  return {
    cobro: datos,
    deposito,
    renglonDelDeposito: renglon,
    cargando,
    fallo,
    cargar,
    puedeVerElRecibo: computed(() => sesion.puede('cuentas-por-cobrar.cobros.ver')),
  };
}

/** El recibo para imprimir y el nombre y NIT de la empresa que lo emite (de la sesión). */
export function usarReciboDeCobro(id: () => string) {
  const sesion = usarSesion();
  const { datos, cargando, fallo, cargar } = usarCarga<ReciboDeCobro | null>(
    () => apiCobros.recibo(id()),
    null,
    'No se pudo traer el recibo.',
  );
  const empresa = computed(() =>
    sesion.empresa ? { nombre: sesion.empresa.nombre, nit: sesion.empresa.nit ?? null } : null,
  );
  return { recibo: datos, empresa, cargando, fallo, cargar, imprimir: () => window.print() };
}
