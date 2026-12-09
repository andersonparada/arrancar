import { FuncionNoDisponible } from '../dominio/errores-de-funciones.js';
import type { FuncionesDeEmpresa } from './puertos/puertos-de-movimientos.js';

/**
 * La caja con turnos, sus movimientos y la confirmación de lo que viaja al banco solo corren en una empresa con la
 * función `caja` encendida (y esa función exige Bancos al encenderse). Va dentro de la unidad de trabajo.
 * @throws FuncionNoDisponible (`caja_no_disponible`) si la empresa no la tiene encendida.
 */
export async function exigirCajaEncendida(funciones: Pick<FuncionesDeEmpresa, 'cajaEncendida'>): Promise<void> {
  if (!(await funciones.cajaEncendida())) throw new FuncionNoDisponible('caja');
}
