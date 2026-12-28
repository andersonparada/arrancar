import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConsultasDeDevoluciones } from '../../puertos/puertos-de-embargos.js';

export interface LecturaDeLaRelacion {
  devoluciones: Pick<ConsultasDeDevoluciones, 'trabajaAun'>;
  reloj: Reloj;
}

/**
 * Si la persona sigue trabajando aquí. La usan el pago del reintegro y la pantalla, para que nunca digan cosas distintas:
 * decide con hoy, no con la fecha que se escriba en el reintegro.
 */
export async function sigueTrabajando(
  { devoluciones, reloj }: LecturaDeLaRelacion,
  operador: Operador,
  trabajadorId: string,
): Promise<boolean> {
  return devoluciones.trabajaAun(trabajadorId, await reloj.hoy(operador));
}
