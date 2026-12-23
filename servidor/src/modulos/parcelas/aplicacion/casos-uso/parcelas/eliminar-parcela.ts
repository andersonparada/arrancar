import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ParcelaConRegistros } from '../../../dominio/errores-de-parcela.js';
import { RECURSO_DE_MEDICIONES } from '../mediciones/archivo-de-medicion.js';
import { fichaDeParcela, parcelaExistente, type DependenciasDeParcelas } from './dependencias-de-parcelas.js';

export class EliminarParcela {
  constructor(private readonly dependencias: DependenciasDeParcelas) {}

  /**
   * Solo si no tiene subparcelas, mediciones vigentes ni períodos de uso (ni nada de otros módulos, que la base lo
   * impide); las mediciones anuladas se van con ella, y sus planos. Queda en la auditoría la parcela como estaba, con sus mediciones
   * e inmuebles.
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   * @throws ParcelaConRegistros si tiene subparcelas, mediciones vigentes, usos u otros registros: entonces se inactiva.
   * @throws ErrorEsperado de un módulo de rubro si la parcela tiene una ocupación o un ciclo abierto.
   */
  ejecutar(operador: Operador, parcelaId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, mediciones, avisos, auditoria, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const parcela = await parcelaExistente(repositorio, parcelaId);
      if (await this.tieneRegistros(parcelaId)) throw new ParcelaConRegistros();
      await avisos.porEliminar(operador, { parcelaId });
      const anterior = await fichaDeParcela(this.dependencias, operador, parcelaId);
      const planos = await mediciones.eliminarAnuladasDe(parcelaId);
      await repositorio.eliminar(parcela);
      for (const archivoId of planos) await documentos.eliminar(archivoId, RECURSO_DE_MEDICIONES);
      await auditoria.registrar({ recurso: 'parcelas.parcelas', registroId: parcelaId, accion: 'eliminar', anterior });
    });
  }

  private async tieneRegistros(parcelaId: string): Promise<boolean> {
    const { consultas, consultasDeMediciones, consultasDeUsos } = this.dependencias;
    return (
      (await consultas.contarHijas(parcelaId)) > 0 ||
      (await consultasDeMediciones.hayVigentes(parcelaId)) ||
      (await consultasDeUsos.hay(parcelaId))
    );
  }
}
