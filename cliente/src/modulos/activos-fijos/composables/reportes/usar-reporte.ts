import { computed, reactive, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiReportes } from '../../servicios/reportes.api';
import { fechaDeHoyEn } from '../activos/fecha-de-hoy';
import { consultaDeFiltros, filtrosIniciales, resumenDeFiltros } from './filtros-de-reporte';
import type { CampoDeFiltro, DefinicionDeReporte, FiltrosDeReporte } from './tipos-de-reporte';
import { usarCargaDeReporte } from './usar-carga-de-reporte';
import { usarCatalogosDeReporte } from './usar-catalogos-de-reporte';

type Catalogos = ReturnType<typeof usarCatalogosDeReporte>;

/** Cuando los catálogos llegan se proponen los filtros más útiles y se trae el reporte; después, al cambiarlos. */
function proponerYVigilarFiltros(
  origen: { definicion: DefinicionDeReporte; filtros: FiltrosDeReporte },
  catalogos: Catalogos,
  cargar: () => Promise<void>,
): void {
  const sesion = usarSesion();
  watch(
    catalogos.listo,
    (listo) => {
      if (!listo) return;
      const hoy = fechaDeHoyEn(sesion.config('core.regional.zona_horaria', 'America/Guatemala'));
      Object.assign(origen.filtros, filtrosIniciales(origen.definicion, { meses: catalogos.periodos.value, hoy }));
      void cargar();
    },
    { immediate: true },
  );
  alDejarDeEscribir(origen.filtros, () => {
    if (catalogos.listo.value) void cargar();
  });
}

/** Lo que se lee de un filtro en el encabezado impreso: el nombre en vez del id y la fecha con su formato. */
function textoDeFiltro(catalogos: Catalogos, campo: CampoDeFiltro, valor: string): string {
  if (campo.tipo === 'fecha') return formatearFecha(valor);
  return catalogos.opcionesDe(campo).find((opcion) => opcion.valor === valor)?.texto ?? valor;
}

/**
 * Un reporte con sus filtros: al abrir propone los filtros más útiles, trae el reporte cuando están completos y
 * lo vuelve a traer al cambiarlos (el texto espera a que se deje de escribir). `convertir` arma lo que la
 * pantalla dibuja a partir de lo que respondió el servidor.
 */
export function usarReporte<T>(definicion: DefinicionDeReporte, convertir: (datos: unknown) => T, vacio: T) {
  const catalogos = usarCatalogosDeReporte();
  const filtros = reactive<FiltrosDeReporte>(Object.fromEntries(definicion.campos.map((campo) => [campo.clave, ''])));
  const carga = usarCargaDeReporte(definicion, filtros, { alRecibir: convertir, vacio });
  proponerYVigilarFiltros({ definicion, filtros }, catalogos, carga.cargar);

  const intercambio = usarIntercambio(apiReportes.intercambio(definicion.ruta), async () => {});
  return {
    ...carga,
    ...{ filtros, catalogos, imprimir: (): void => window.print() },
    exportar: (): Promise<void> => intercambio.exportar(consultaDeFiltros(filtros)),
    lineasDeFiltros: computed(() =>
      resumenDeFiltros(definicion, filtros, (campo, valor) => textoDeFiltro(catalogos, campo, valor)),
    ),
  };
}
