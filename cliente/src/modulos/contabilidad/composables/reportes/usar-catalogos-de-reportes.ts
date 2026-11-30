import { computed, onMounted, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiCuentas, type Cuenta } from '../../servicios/cuentas.api';
import { apiTercerosParaPartidas, type TerceroElegible } from '../../servicios/terceros-para-partidas.api';
import { opcionesDeCuentasDeReporte, opcionesDeTercerosDeReporte } from './opciones-de-reportes';

/**
 * Las cuentas para elegir en un reporte. Exige `contabilidad.cuentas.ver`: sin él no se pide nada y la pantalla lo
 * explica. Si la lista falla, `fallo` lo dice y `reintentar` la vuelve a pedir.
 */
export function usarCuentasDeReporte(soloDetalle: boolean, vacia?: string) {
  const puedeVer = usarSesion().puede('contabilidad.cuentas.ver');
  const cuentas = ref<Cuenta[]>([]);
  const cargando = ref(puedeVer);
  const fallo = ref(false);

  async function traer(): Promise<void> {
    if (!puedeVer) return;
    cargando.value = true;
    fallo.value = false;
    try {
      cuentas.value = await apiCuentas.listar();
    } catch {
      fallo.value = true;
    } finally {
      cargando.value = false;
    }
  }
  onMounted(traer);
  const opciones = computed(() => opcionesDeCuentasDeReporte(cuentas.value, soloDetalle, vacia));
  return { opciones, puedeVer, cargando, fallo, reintentar: traer };
}

/** Los terceros para filtrar el auxiliar; quien no puede verlos simplemente no tiene el filtro. */
export function usarTercerosDeReporte() {
  const puedeVer = usarSesion().puede('terceros.ver');
  const terceros = ref<TerceroElegible[]>([]);
  onMounted(async () => {
    if (puedeVer) terceros.value = await apiTercerosParaPartidas.listar().catch(() => []);
  });
  return { opciones: computed(() => opcionesDeTercerosDeReporte(terceros.value)), puedeVer };
}
