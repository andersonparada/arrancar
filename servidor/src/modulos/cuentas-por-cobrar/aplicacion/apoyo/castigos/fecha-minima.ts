import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { fechaMinimaDeCastigo, type FechaMinimaDeCastigo } from '../../../dominio/fecha-de-castigo.js';
import { hayDeSaldoInicial } from '../../../dominio/fecha-de-inicio.js';
import type { DependenciasDeCastigos } from './dependencias-de-castigos.js';

export interface CastigoPorFechar {
  cargo: DocumentoPorCobrar;
  montoCentavos: number;
  hoy: string;
}

/** La fecha mínima de castigar ese monto, la misma para la propuesta y para el registro. */
export async function fechaMinimaPara(
  { cabida, cargaInicial }: Pick<DependenciasDeCastigos, 'cabida' | 'cargaInicial'>,
  operador: Operador,
  { cargo, montoCentavos, hoy }: CastigoPorFechar,
): Promise<FechaMinimaDeCastigo> {
  const carga = hayDeSaldoInicial([cargo]) ? await cargaInicial.obtener(operador) : null;
  const reabiertoEl = await cabida.enElCargo(cargo.id, montoCentavos, hoy);
  return fechaMinimaDeCastigo({ cargo, fechaDeInicio: carga?.fechaDeInicio ?? null, reabiertoEl });
}
