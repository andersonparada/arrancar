import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { RenglonDePresupuesto } from '../../../dominio/renglon-de-presupuesto.js';
import type { RenglonDePresupuestoDto, SolicitudDeRenglon } from '../../dto/presupuesto.dto.js';
import {
  cicloAbiertoParaPresupuesto,
  comprobarReferenciasDelRenglon,
  renglonDelCiclo,
  type DependenciasDePresupuesto,
} from './dependencias-de-presupuesto.js';

export class GuardarRenglonDePresupuesto {
  constructor(private readonly dependencias: DependenciasDePresupuesto) {}

  /**
   * Agrega un renglón al presupuesto del ciclo, o cambia el que se indica con `renglonId`. Con cantidad y costo
   * unitario el monto se calcula (redondeado a centavos).
   * @throws RecursoNoEncontrado si el ciclo, el renglón, el rubro, el tipo de labor o el artículo no existen.
   * @throws CicloNoAbierto si el ciclo está cerrado o anulado.
   * @throws RenglonDePresupuestoInvalido si no cumple las reglas.
   */
  ejecutar(
    operador: Operador,
    entrada: { cicloId: string; renglonId: string | null; solicitud: SolicitudDeRenglon },
  ): Promise<RenglonDePresupuestoDto> {
    const { unidadDeTrabajo, ciclos, repositorio, consultas, referencias } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloAbiertoParaPresupuesto(ciclos, entrada.cicloId);
      await comprobarReferenciasDelRenglon(referencias, entrada.solicitud);
      if (entrada.renglonId === null) {
        const { localidadId } = ciclo.instantanea();
        const contexto = {
          empresaId: Identificador.desde<'Empresa'>(operador.empresaId),
          cicloId: entrada.cicloId,
          localidadId,
        };
        const nuevo = RenglonDePresupuesto.crear(contexto, entrada.solicitud);
        await repositorio.agregar([nuevo]);
        return consultas.obtener(nuevo.id.valor);
      }
      const renglon = await renglonDelCiclo(repositorio, { cicloId: entrada.cicloId, renglonId: entrada.renglonId });
      renglon.cambiarDatos(entrada.solicitud);
      await repositorio.guardar(renglon);
      return consultas.obtener(entrada.renglonId);
    });
  }
}
