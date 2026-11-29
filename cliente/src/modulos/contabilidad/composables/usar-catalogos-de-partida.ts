import { computed, onMounted, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiCentrosParaPartidas } from '../servicios/centros-para-partidas.api';
import { apiCuentas, type Cuenta } from '../servicios/cuentas.api';
import type { LineaDePartida } from '../servicios/partidas.api';
import { apiTercerosParaPartidas, type TerceroElegible } from '../servicios/terceros-para-partidas.api';
import { avisoDeCuentas, estadoDeCuentas } from './estado-de-cuentas-de-partida';
import { centroDeLinea } from './opciones-de-partida';
import {
  opcionesDeCentros,
  opcionesDeCuentas,
  opcionesDeTerceros,
  type CatalogoDeCentros,
} from './opciones-de-partida';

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

/** Las opciones del selector de centro de costo, con los centros inactivos que el borrador ya usa. */
const opcionesDeCentro = (catalogo: Ref<CatalogoDeCentros>, enUso: Ref<LineaDePartida[]>) =>
  computed(() =>
    opcionesDeCentros(
      catalogo.value,
      enUso.value.map((l) => centroDeLinea(l)),
    ),
  );

/** Localidades y departamentos para el centro de costo; cada lista se pide solo a quien puede verla (el servidor aplica su alcance). */
function usarCentrosDeLaPartida(sesion: ReturnType<typeof usarSesion>) {
  const catalogo = ref<CatalogoDeCentros>({ localidades: [], departamentos: [] });
  const puedeElegir = sesion.puede('empresas.localidades.ver') || sesion.puede('empresas.departamentos.ver');
  onMounted(async () => {
    const [localidades, departamentos] = await Promise.all([
      sesion.puede('empresas.localidades.ver') ? apiCentrosParaPartidas.localidades().catch(() => []) : [],
      sesion.puede('empresas.departamentos.ver') ? apiCentrosParaPartidas.departamentos().catch(() => []) : [],
    ]);
    catalogo.value = { localidades, departamentos };
  });
  return { catalogo, puedeElegir };
}

const situacionDe = (puedeVer: boolean, propias: ReturnType<typeof usarCuentasDeLaPartida>) => ({
  puedeVer,
  cargando: propias.cargando.value,
  fallo: propias.motivoDelFallo.value !== null,
});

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
  const centros = usarCentrosDeLaPartida(sesion);
  const opcionesDeCuenta = computed(() => opcionesDeCuentas(propias.cuentas.value, enUso.value));
  const estado = computed(() => estadoDeCuentas(situacionDe(puedeVer, propias), opcionesDeCuenta.value.length));
  const pide = (cuentaId: string | null, auxiliar: 'pideTercero' | 'pideCentroDeCosto'): boolean =>
    !!cuentaId && !!propias.cuentas.value.find((cuenta) => cuenta.id === cuentaId)?.[auxiliar];

  return {
    opcionesDeCentro: opcionesDeCentro(centros.catalogo, enUso),
    puedeElegirCentros: centros.puedeElegir,
    pideCentroDeCosto: (cuentaId: string | null) => pide(cuentaId, 'pideCentroDeCosto'),
    opcionesDeCuenta,
    opcionesDeTercero: computed(() => opcionesDeTerceros(terceros.value)),
    puedeElegirTerceros,
    pideTercero: (cuentaId: string | null) => pide(cuentaId, 'pideTercero'),
    estadoDeCuentas: estado,
    avisoDeCuentas: computed(() => avisoDeCuentas(estado.value, propias.motivoDelFallo.value ?? '')),
    reintentarCuentas: propias.traer,
  };
}
