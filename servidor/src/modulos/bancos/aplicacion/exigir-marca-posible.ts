import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { COMPRAS_PAGADAS_EN_EL_LIBRO } from '../dominio/asignacion-de-concepto.js';
import { MODULO_CUENTAS_POR_PAGAR } from '../dominio/conceptos-reservados.js';
import { CuentasPorPagarInactivo, NotaNoSeMarcaConComprasPagadas } from '../dominio/errores-de-origen.js';
import type { ModulosDeOrigen } from './puertos/modulos-de-origen.js';

/**
 * Una nota solo se marca si Cuentas por pagar está activo y la empresa no anota sus compras como pagadas.
 * @throws CuentasPorPagarInactivo o NotaNoSeMarcaConComprasPagadas.
 */
export async function exigirMarcaPosible(modulos: ModulosDeOrigen, operador: Operador): Promise<void> {
  if (!(await modulos.estaActivo(operador, MODULO_CUENTAS_POR_PAGAR))) throw new CuentasPorPagarInactivo();
  if ((await modulos.activos(operador)).has(COMPRAS_PAGADAS_EN_EL_LIBRO)) throw new NotaNoSeMarcaConComprasPagadas();
}
