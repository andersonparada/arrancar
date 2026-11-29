import { computed, onMounted, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiCuentas, type Cuenta } from '../servicios/cuentas.api';
import type { LineaDePartida } from '../servicios/partidas.api';
import { apiTercerosParaPartidas, type TerceroElegible } from '../servicios/terceros-para-partidas.api';
import { avisoDeCuentas, estadoDeCuentas } from './estado-de-cuentas-de-partida';
import { opcionesDeCuentas, opcionesDeTerceros } from './opciones-de-partida';

/** Trae las cuentas guardando el motivo si falla, para distinguir un fallo de «no hay cuentas». */
function usarCuentasDeLaPartida(puedeVer: boolean) {
  const cuentas = ref<Cuenta[]>([]);
  const cargando = ref(puedeVer);
  const motivoDelFallo = ref<string | null>(null);

  async function traer(): Promise<void> {
    if (!puedeVer) return;
    cargando.value = true;
    motivoDelFallo.value = null;
    try {
      cuentas.value = await apiCuentas.listar();
    } catch (error) {
      motivoDelFallo.value = error instanceof Error ? error.message : 'No se pudo traer la lista de cuentas.';
    } finally {
      cargando.value = false;
    }
  }
  onMounted(traer);
  return { cuentas, cargando, motivoDelFallo, traer };
}

/** Los terceros solo se piden a quien puede verlos; si falla, la línea se escribe igual, sin el selector. */
function usarTercerosDeLaPartida(puedeVer: boolean) {
  const terceros = ref<TerceroElegible[]>([]);
  onMounted(async () => {
    if (puedeVer) terceros.value = await apiTercerosParaPartidas.listar().catch(() => []);
  });
  return terceros;
}

/**
 * Las cuentas y los terceros que se pueden elegir en las líneas. La lista de cuentas exige `contabilidad.cuentas.ver`
 * (la misma de la nomenclatura): sin él se avisa en vez de mostrar una lista vacía, y un fallo se puede reintentar.
 */
export function usarCatalogosDePartida(enUso: Ref<LineaDePartida[]>) {
  const sesion = usarSesion();
  const puedeElegirTerceros = sesion.puede('terceros.ver');
  const puedeVer = sesion.puede('contabilidad.cuentas.ver');
  const propias = usarCuentasDeLaPartida(puedeVer);
  const terceros = usarTercerosDeLaPartida(puedeElegirTerceros);

  const opcionesDeCuenta = computed(() => opcionesDeCuentas(propias.cuentas.value, enUso.value));
  const estado = computed(() =>
    estadoDeCuentas(
      { puedeVer, cargando: propias.cargando.value, fallo: propias.motivoDelFallo.value !== null },
      opcionesDeCuenta.value.length,
    ),
  );
  const pideTercero = (cuentaId: string | null): boolean =>
    !!cuentaId && !!propias.cuentas.value.find((cuenta) => cuenta.id === cuentaId)?.pideTercero;

  return {
    opcionesDeCuenta,
    opcionesDeTercero: computed(() => opcionesDeTerceros(terceros.value)),
    puedeElegirTerceros,
    pideTercero,
    estadoDeCuentas: estado,
    avisoDeCuentas: computed(() => avisoDeCuentas(estado.value, propias.motivoDelFallo.value ?? '')),
    reintentarCuentas: propias.traer,
  };
}
