import { RecursoNoEncontrado } from '../../../../compartido/aplicacion/errores.js';
import type { Operador } from '../../../../compartido/aplicacion/operador.js';
import type { EmpresasDeLaCuenta } from '../../puertos/duenos-de-empresas.js';

export interface EmpresaAdministrada {
  cuentaId: string;
  empresaId: string;
}

/**
 * El operador de soporte con la empresa que administra como activa, para que la auditoría quede en ella.
 * @throws RecursoNoEncontrado si la empresa no es de esa cuenta.
 */
export async function operadorEnLaEmpresa(
  empresas: EmpresasDeLaCuenta,
  soporte: Operador,
  { cuentaId, empresaId }: EmpresaAdministrada,
): Promise<Operador> {
  const delaCuenta = await empresas.listar(cuentaId);
  if (!delaCuenta.some(({ id }) => id === empresaId)) throw new RecursoNoEncontrado('La empresa');
  return { ...soporte, cuentaId, empresaId };
}
