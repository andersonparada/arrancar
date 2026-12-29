import { usarCarga } from '@/modulos/core/composables/usar-carga';
import {
  apiMostrador,
  type CajaDelMostrador,
  type FormaDelMostrador,
  type MedioDelMostrador,
  type OpcionesDeProducto,
  type ProductoDelMostrador,
} from '../servicios/mostrador.api';
import { porNombre } from './reglas-del-mostrador';

export interface CatalogoDelMostrador {
  cajas: CajaDelMostrador[];
  formas: FormaDelMostrador[];
  productos: ProductoDelMostrador[];
  opciones?: OpcionesDeProducto[];
  medios: MedioDelMostrador[];
  pideMotivoDeControl: boolean;
  preciosConIva?: boolean;
  localidades?: { id: string; nombre: string }[];
}

const VACIO: CatalogoDelMostrador = {
  cajas: [],
  formas: [],
  productos: [],
  medios: [],
  pideMotivoDeControl: false,
};

async function traerElCatalogo(): Promise<CatalogoDelMostrador> {
  const servido = await apiMostrador.catalogo();
  const { cajas, formas, productos, medios, pideMotivoDeControl, preciosConIva, localidades = [] } = servido;
  const { opciones = [] } = servido;
  return {
    preciosConIva,
    cajas: porNombre(cajas.filter((caja) => caja.activa)),
    formas,
    productos,
    opciones,
    medios: porNombre(medios.filter((medio) => medio.activo)),
    pideMotivoDeControl,
    localidades: porNombre(localidades),
  };
}

/** Trae al abrir el mostrador lo que se vende y con qué se cobra; `cargar` lo vuelve a pedir (p. ej. tras cambiar de usuario). */
export function usarCatalogoDelMostrador() {
  return usarCarga(traerElCatalogo, VACIO, 'No se pudo cargar el mostrador. Revise la conexión e intente de nuevo.');
}
