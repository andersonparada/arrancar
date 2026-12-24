import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type * as contrato from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import { cambiarGente } from './cambiar-gente.js';
import type { DependenciasDelDia } from './dependencias.js';
import { registrarNuevas } from './registrar-nuevas.js';
import { moverAplicaciones, retirarLabores } from './retirar-labores.js';

export class RegistrarLaboresDelDia {
  constructor(private readonly dependencias: DependenciasDelDia) {}

  /**
   * Corre en la transacción de Planilla. Primero retira (libera la tarjeta), después registra y por último cambia la
   * gente de lo que se conserva. `cambiarGente` y `retirar` se admiten siempre.
   * @throws LaborDelDiaRechazada, RecursoNoEncontrado, FechaDeLaborInvalida
   */
  async ejecutar(operador: Operador, orden: contrato.OrdenDeLaboresDelDia): Promise<contrato.LaboresDelDiaRegistradas> {
    const retiradas = await retirarLabores(this.dependencias, operador, orden.retirar);
    const nuevas = await registrarNuevas(this.dependencias, { operador, orden });
    const aplicacionesPorRevisar = await moverAplicaciones(this.dependencias, retiradas, nuevas);
    await cambiarGente(this.dependencias, operador, orden.cambiarGente);
    return {
      labores: nuevas.map(({ cicloId: _, ...labor }) => labor),
      aplicacionesPorRevisar,
    };
  }
}
