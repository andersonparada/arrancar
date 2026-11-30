import { usarCarga } from '@/modulos/core/composables/usar-carga';
import {
  apiMostrador,
  type CajaDelMostrador,
  type FormaDelMostrador,
  type MedioDelMostrador,
  type ProductoDelMostrador,
} from '../servicios/mostrador.api';
import { porNombre } from './reglas-del-mostrador';

export interface CatalogoDelMostrador {
  cajas: CajaDelMostrador[];
  formas: FormaDelMostrador[];
  productos: ProductoDelMostrador[];
  medios: MedioDelMostrador[];
}

const VACIO: CatalogoDelMostrador = { cajas: [], formas: [], productos: [], medios: [] };

async function traerElCatalogo(): Promise<CatalogoDelMostrador> {
  const [cajas, formas, productos, medios] = await Promise.all([
    apiMostrador.cajas(),
    apiMostrador.formas(),
    apiMostrador.productos(),
    apiMostrador.medios(),
  ]);
  return {
    cajas: porNombre(cajas.filter((caja) => caja.activa)),
    formas,
    productos,
    medios: porNombre(medios.filter((medio) => medio.activo)),
  };
}

/** Trae al abrir el mostrador lo que se vende y con qué se cobra; `cargar` lo vuelve a pedir (p. ej. tras cambiar de usuario). */
export function usarCatalogoDelMostrador() {
  return usarCarga(traerElCatalogo, VACIO, 'No se pudo cargar el mostrador. Revise la conexión e intente de nuevo.');
}
