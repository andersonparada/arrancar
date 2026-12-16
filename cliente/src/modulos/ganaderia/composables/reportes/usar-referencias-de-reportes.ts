import { computed, type ComputedRef } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiConteos, type Conteo } from '../../servicios/conteos.api';
import { apiLotes, type LoteEnLista } from '../../servicios/lotes.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import type { CampoDeFiltro, DefinicionDeReporte } from './definiciones-de-reportes';
import { campoDisponible, impedimentoDelReporte, opcionesPorCampo } from './opciones-de-reportes';

/** Con cualquiera de estos permisos el servidor entrega las fincas y los terceros para elegir (`/ganaderia/catalogos`). */
const PERMISOS_DEL_CATALOGO = [
  ...['ganaderia.animales.ver', 'ganaderia.lotes.crear', 'ganaderia.lotes.editar', 'ganaderia.traslados.crear'],
  ...['ganaderia.potreros.ver', 'ganaderia.jornadas.crear', 'ganaderia.compras.ver', 'ganaderia.ventas.ver'],
  ...['ganaderia.bajas.ver', 'ganaderia.bajas.crear', 'ganaderia.conteos.ver', 'ganaderia.conteos.crear'],
  ...['ganaderia.leche.crear', 'ganaderia.leche.editar', 'ganaderia.compras.crear', 'ganaderia.ventas.crear'],
];

type Definicion = ComputedRef<DefinicionDeReporte | undefined>;

/** Los lotes y los conteos cerrados se piden solo si el reporte los usa y el usuario puede verlos. */
function usarListasDelReporte(definicion: Definicion) {
  const sesion = usarSesion();
  const sePide = (campo: CampoDeFiltro, permiso: string): boolean =>
    (definicion.value?.campos.includes(campo) ?? false) && sesion.puede(permiso);
  const lotes = usarCarga(
    () => (sePide('loteId', 'ganaderia.lotes.ver') ? apiLotes.listar() : Promise.resolve([])),
    [] as LoteEnLista[],
    'No se pudieron cargar los lotes.',
  );
  const conteos = usarCarga(
    () =>
      sePide('conteoId', 'ganaderia.conteos.ver') ? apiConteos.listar({ estado: 'cerrado' }) : Promise.resolve([]),
    [] as Conteo[],
    'No se pudieron cargar los conteos.',
  );
  const recargar = (): void => {
    void lotes.cargar();
    void conteos.cargar();
  };
  return { lotes: lotes.datos, conteos: conteos.datos, cargandoConteos: conteos.cargando, recargar };
}

/** Qué puede ver el usuario: sin permiso o sin lista, un filtro de selector no se ofrece. */
function usarDisponibilidad(catalogos: ReturnType<typeof usarCatalogos>) {
  const sesion = usarSesion();
  const habilitadas = usarEspeciesHabilitadas();
  return computed(() => ({
    fincas: catalogos.hayFincas.value,
    terceros: catalogos.terceros.value.length > 0,
    habilitadas: habilitadas.value,
    lotes: sesion.puede('ganaderia.lotes.ver'),
    conteos: sesion.puede('ganaderia.conteos.ver'),
  }));
}

/**
 * Lo que los selectores de los filtros ofrecen (fincas, terceros, lotes, conteos cerrados, especies y categorías) y
 * cuáles filtros se muestran. Un filtro sin lista, por falta de permiso, simplemente no se ofrece.
 */
export function usarReferenciasDeReportes(definicion: Definicion) {
  const habilitadas = usarEspeciesHabilitadas();
  const catalogos = usarCatalogos(PERMISOS_DEL_CATALOGO);
  const listas = usarListasDelReporte(definicion);
  const disponibilidad = usarDisponibilidad(catalogos);
  const opciones = computed(() =>
    opcionesPorCampo({
      ...{ fincas: catalogos.fincas.value, terceros: catalogos.terceros.value, habilitadas: habilitadas.value },
      ...{ lotes: listas.lotes.value, conteos: listas.conteos.value },
    }),
  );
  const nombreDeFinca = (id: string): string =>
    catalogos.fincas.value.find((finca) => finca.valor === id)?.texto ?? 'Otra finca';
  return {
    ...{ opciones, conteos: listas.conteos, recargar: listas.recargar, nombreDeFinca },
    impedimento: computed(() =>
      impedimentoDelReporte(definicion.value, {
        ...{ puedeVerConteos: disponibilidad.value.conteos, cargando: listas.cargandoConteos.value },
        hayConteos: (opciones.value.conteoId?.length ?? 0) > 0,
      }),
    ),
    visible: (campo: CampoDeFiltro): boolean => campoDisponible(campo, disponibilidad.value),
  };
}
