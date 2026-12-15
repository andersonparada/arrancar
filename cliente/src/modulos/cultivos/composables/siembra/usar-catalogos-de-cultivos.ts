import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCatalogosDeCultivos, type CatalogosDeCultivos } from '../../servicios/catalogos-de-cultivos.api';

const SIN_CATALOGOS: CatalogosDeCultivos = {
  localidades: [],
  parcelas: [],
  cultivos: [],
  variedades: [],
  destinos: [],
  rubros: [],
  tiposDeLabor: [],
  ciclosParaLabor: [],
  productosDeCiclos: [],
};

/** Trae de una vez las listas para elegir de las ventanas de Cultivos; si falla, avisa y quedan vacías. */
export function usarCatalogosDeCultivos() {
  return usarCarga(
    () => apiCatalogosDeCultivos.obtener(),
    SIN_CATALOGOS,
    'No se pudieron cargar las listas para elegir.',
  ).datos;
}
