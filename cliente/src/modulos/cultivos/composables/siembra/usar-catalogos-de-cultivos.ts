import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCatalogosDeCultivos, type CatalogosDeCultivos } from '../../servicios/catalogos-de-cultivos.api';

const SIN_CATALOGOS: CatalogosDeCultivos = {
  localidades: [],
  parcelas: [],
  cultivos: [],
  variedades: [],
  destinos: [],
  cultivosConDestino: [],
  rubros: [],
  tiposDeLabor: [],
  ciclosParaLabor: [],
  productosDeCiclos: [],
  ciclosCerradosParaSubproductos: [],
  productosDeCiclosCerrados: [],
  bodegasParaCosechar: [],
  ultimasBodegasDeCosecha: [],
};

/** Como `usarCatalogosDeCultivos`, pero con el estado de la carga (`cargando`, `fallo`) para no tomar lo vacío por respuesta. */
export function usarCargaDeCatalogosDeCultivos() {
  return usarCarga(
    () => apiCatalogosDeCultivos.obtener(),
    SIN_CATALOGOS,
    'No se pudieron cargar las listas para elegir.',
  );
}

/** Trae de una vez las listas para elegir de las ventanas de Cultivos; si falla, avisa y quedan vacías. */
export const usarCatalogosDeCultivos = () => usarCargaDeCatalogosDeCultivos().datos;
