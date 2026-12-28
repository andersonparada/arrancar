import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import { apiCatalogosDeGanaderia, type CatalogosDeGanaderia } from '../../servicios/catalogos.api';

const VACIOS: CatalogosDeGanaderia = {
  fincas: [],
  terceros: [],
  articulos: [],
  parcelas: [],
  razas: [],
  fierros: [],
  productosSanitarios: [],
  instalaciones: [],
};

/**
 * Las fincas, los terceros y los artículos para elegir en las ventanas, ya como opciones de selector (por nombre).
 * Solo se piden si el usuario puede crear o editar con `permisos`: quien solo mira no necesita las listas (y el
 * servidor se las negaría con un aviso inútil).
 */
export function usarCatalogos(permisos: string[]) {
  const sesion = usarSesion();
  const { datos } = usarCarga(
    () =>
      permisos.some((permiso) => sesion.puede(permiso)) ? apiCatalogosDeGanaderia.obtener() : Promise.resolve(VACIOS),
    VACIOS,
    'No se pudieron cargar las listas para elegir.',
  );
  return {
    fincas: computed(() => opcionesDeRegistros(datos.value.fincas, (finca) => finca.nombre, true)),
    terceros: computed(() => opcionesDeRegistros(datos.value.terceros, (tercero) => tercero.nombre, false)),
    articulos: computed(() =>
      opcionesDeRegistros(datos.value.articulos, (articulo) => `${articulo.nombre} (${articulo.codigo})`, false),
    ),
    potreros: computed(() => datos.value.parcelas),
    razas: computed(() => datos.value.razas),
    fierros: computed(() => opcionesDeRegistros(datos.value.fierros, (fierro) => fierro.nombre, false)),
    productosParaAplicar: computed(() => datos.value.productosSanitarios),
    instalaciones: computed(() => datos.value.instalaciones),
    hayFincas: computed(() => datos.value.fincas.length > 0),
    hayArticulos: computed(() => datos.value.articulos.length > 0),
  };
}
