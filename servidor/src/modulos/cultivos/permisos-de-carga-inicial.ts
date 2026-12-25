import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Cargar el costo de lo que ya estaba sembrado crea costo sin documento (S-3) y enseña las compras anteriores (P-7). */
export const PERMISO_DE_CARGA_INICIAL: DefinicionPermiso = {
  clave: 'cultivos.ciclos.cargar-saldo-inicial',
  descripcion:
    'Cargar el costo acumulado de los ciclos al corte de la carga inicial (crea costo sin documento y muestra las compras anteriores de la bolsa común de su localidad)',
};
