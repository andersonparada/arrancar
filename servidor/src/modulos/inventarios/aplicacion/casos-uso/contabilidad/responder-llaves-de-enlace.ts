import type { LlaveDeEnlace, RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { ETIQUETA_DE_TIPO_DE_INVENTARIO, TIPOS_DE_INVENTARIO } from '../../../dominio/tipos-de-inventario.js';

const llaves = (nombres: Readonly<Record<string, string>>): LlaveDeEnlace[] =>
  Object.entries(nombres).map(([llave, nombre]) => ({ llave, nombre, activo: true }));

const porTipo = () =>
  llaves(Object.fromEntries(TIPOS_DE_INVENTARIO.map((tipo) => [tipo, ETIQUETA_DE_TIPO_DE_INVENTARIO[tipo]])));

const LLAVES_POR_ROL: Partial<Record<RolDeCuenta, () => LlaveDeEnlace[]>> = {
  inventario: porTipo,
  costo_de_ventas: porTipo,
  entradas_sin_compra: () =>
    llaves({
      existencia_inicial: 'Existencia inicial',
      donacion_recibida: 'Donación recibida',
      aporte: 'Aporte',
      produccion_propia: 'Producción propia',
      otra: 'Otra entrada',
    }),
  donaciones_y_muestras: () => llaves({ donacion: 'Donación', muestra: 'Muestra' }),
  faltantes_de_inventario: () => llaves({ con_soporte: 'Con soporte', sin_soporte: 'Sin soporte' }),
};

/** Las llaves de los roles de Inventarios (`contabilidad.llaves_de_enlace`); `null` para los demás. */
export function llavesDeEnlaceDeInventarios(rol: RolDeCuenta): LlaveDeEnlace[] | null {
  return LLAVES_POR_ROL[rol]?.() ?? null;
}
