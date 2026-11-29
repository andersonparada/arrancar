import { computed, onMounted, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiCuentas, type Cuenta } from '../servicios/cuentas.api';
import type { LineaDePartida } from '../servicios/partidas.api';
import { apiTercerosParaPartidas, type TerceroElegible } from '../servicios/terceros-para-partidas.api';
import { opcionesDeCuentas, opcionesDeTerceros } from './opciones-de-partida';

/**
 * Las cuentas y los terceros que se pueden elegir en las líneas. Los terceros solo se piden a quien puede verlos:
 * sin ese permiso la línea se escribe igual, sin el selector.
 */
export function usarCatalogosDePartida(enUso: Ref<LineaDePartida[]>) {
  const sesion = usarSesion();
  const cuentas = ref<Cuenta[]>([]);
  const terceros = ref<TerceroElegible[]>([]);
  const puedeElegirTerceros = sesion.puede('terceros.ver');

  onMounted(async () => {
    const [propias, ajenos] = await Promise.all([
      apiCuentas.listar().catch(() => []),
      puedeElegirTerceros ? apiTercerosParaPartidas.listar().catch(() => []) : Promise.resolve([]),
    ]);
    cuentas.value = propias;
    terceros.value = ajenos;
  });

  const opcionesDeCuenta = computed(() => opcionesDeCuentas(cuentas.value, enUso.value));
  const opcionesDeTercero = computed(() => opcionesDeTerceros(terceros.value));
  const pideTercero = (cuentaId: string | null): boolean =>
    !!cuentaId && !!cuentas.value.find((cuenta) => cuenta.id === cuentaId)?.pideTercero;

  return {
    opcionesDeCuenta,
    opcionesDeTercero,
    puedeElegirTerceros,
    pideTercero,
    hayCuentas: computed(() => opcionesDeCuenta.value.length > 0),
  };
}
