import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ContratoNoVigente } from '../../../dominio/errores-de-contrato.js';
import { contratoParaAuditar, exigirSinCuotasConHistoria } from './contrato-para-auditar.js';
import { contratoExistente, RECURSO_DE_CONTRATOS, type DependenciasDeContratos } from './dependencias-de-contratos.js';
import { quitarLosUsosDelContrato } from './usos-del-contrato.js';

export class EliminarContrato {
  constructor(private readonly dependencias: DependenciasDeContratos) {}

  /**
   * Elimina un contrato vigente cargado por error, con sus parcelas y los usos cedidos que abrió; en la auditoría queda
   * como estaba, y su documento escaneado se borra. Uno terminado o anulado es historia: se conserva. Con cuotas documentadas o vencidas sin documentar
   * tampoco se elimina: se anula.
   * @throws ContratoConCuotasDocumentadas o ContratoConCuotasVencidas si el calendario ya tiene historia.
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   * @throws ContratoNoVigente si ya está terminado o anulado.
   * @throws ErrorEsperado de un módulo de rubro si no deja quitar el uso cedido.
   */
  ejecutar(operador: Operador, contratoId: string): Promise<void> {
    const { unidadDeTrabajo, contratos, auditoria, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const contrato = await contratoExistente(contratos, contratoId);
      if (contrato.instantanea().estado !== 'vigente') throw new ContratoNoVigente();
      await exigirSinCuotasConHistoria(this.dependencias, operador, { contratoId, accion: 'eliminar' });
      const anterior = await contratoParaAuditar(this.dependencias, contratoId);
      await quitarLosUsosDelContrato(this.dependencias, operador, contratoId);
      await contratos.eliminar(contrato);
      const { archivoId } = contrato.instantanea();
      if (archivoId) await documentos.eliminar(archivoId, RECURSO_DE_CONTRATOS);
      await auditoria.registrar({
        recurso: RECURSO_DE_CONTRATOS,
        registroId: contratoId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
