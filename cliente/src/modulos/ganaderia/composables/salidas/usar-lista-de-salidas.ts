import { computed, reactive, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { conOpcionTodas } from '../animales/opciones-de-animal';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { consultaDeSalidas, filtroInicialDeSalidas, rangoAlReves } from './filtros-de-salidas';

/** Cómo se trae cada lista: qué permiso la ve, qué filtros propios tiene y cómo se le pide al servidor. */
export interface OpcionesDeLista<T, E extends object> {
  permisoVer: string;
  extras: E;
  listar: (consulta: ReturnType<typeof consultaDeSalidas>, extras: E) => Promise<T[]>;
  siFalla: string;
}

/**
 * Lo que comparten las listas de compras, ventas y bajas: el filtro por finca, estado y fechas, los filtros propios de
 * cada una (`extras`), la carga y el peso en la unidad de la empresa.
 */
export function usarListaDeSalidas<T, E extends object>(opciones: OpcionesDeLista<T, E>) {
  const filtro = reactive(filtroInicialDeSalidas());
  const extras = reactive(opciones.extras) as E;
  const catalogos = usarCatalogos([opciones.permisoVer]);
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => opciones.listar(consultaDeSalidas(filtro), extras), [] as T[], opciones.siFalla);
  watch([filtro, extras], cargar);

  const fincas = computed(() => conOpcionTodas(catalogos.fincas.value, 'Todas las fincas'));
  const { mostrar, deLaEmpresa } = usarUnidadDePeso();
  const nombreDeFinca = (id: string): string | null =>
    catalogos.fincas.value.find((finca) => finca.valor === id)?.texto ?? null;

  return {
    filtro,
    extras,
    registros,
    cargando,
    fincas,
    nombreDeFinca,
    rangoAlReves: computed(() => rangoAlReves(filtro)),
    ...{ mostrarPeso: mostrar, peso: deLaEmpresa },
  };
}
