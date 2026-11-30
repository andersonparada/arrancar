import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { marcoValido } from '../../../dominio/marcos/marco.js';
import type { DependenciasDeMarcos } from './dependencias-de-marcos.js';

/**
 * Deja escrito el marco de un ejercicio que aún no tiene fila, con el marco por omisión de la instalación de este
 * momento: así la variable solo propone y un cambio posterior no altera lo ya contabilizado (C. Com. art. 375).
 * Corre dentro de la transacción de quien lo llama.
 */
export class FijarMarcoDelEjercicio {
  constructor(private readonly dependencias: Pick<DependenciasDeMarcos, 'repositorio' | 'configuracion'>) {}

  async ejecutar(operador: Operador, ejercicio: number): Promise<void> {
    const { repositorio, configuracion } = this.dependencias;
    const filas = await repositorio.listar();
    if (filas.some((fila) => fila.desdeEjercicio <= ejercicio)) return;
    const marco = await configuracion.marcoPorOmision(operador);
    await repositorio.guardar(operador.empresaId, { desdeEjercicio: ejercicio, ...marcoValido(ejercicio, { marco }) });
  }
}
