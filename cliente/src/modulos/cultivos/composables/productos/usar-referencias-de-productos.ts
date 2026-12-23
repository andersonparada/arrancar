import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiArticulosParaProductos, type ArticuloParaProducto } from '../../servicios/articulos-para-productos.api';
import { apiDestinos, type Destino } from '../../servicios/destinos.api';
import { opcionesDeProductos, type ElegidoEnProducto } from './opciones-de-productos';

const SIN_ARTICULOS: ArticuloParaProducto[] = [];
const SIN_DESTINOS: Destino[] = [];

/** Lo que se puede elegir en los renglones de la ventana de productos: artículos terminados y destinos, por nombre. */
export function usarReferenciasDeProductos(puedeVerArticulos: boolean, guardados: () => readonly ElegidoEnProducto[]) {
  const { datos: articulos } = usarCarga(
    () => (puedeVerArticulos ? apiArticulosParaProductos.listar() : Promise.resolve(SIN_ARTICULOS)),
    SIN_ARTICULOS,
    'No se pudieron cargar los artículos.',
  );
  const { datos: destinos } = usarCarga(
    () => apiDestinos.listar(),
    SIN_DESTINOS,
    'No se pudieron cargar los destinos.',
  );
  return computed(() => opcionesDeProductos(articulos.value, destinos.value, guardados()));
}
