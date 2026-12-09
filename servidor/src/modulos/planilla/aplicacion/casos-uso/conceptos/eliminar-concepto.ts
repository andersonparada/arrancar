import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ConceptoEnUso } from '../../../dominio/errores-de-concepto.js';
import { conceptoExistente, type DependenciasDeConceptos } from './dependencias-de-conceptos.js';

export class EliminarConcepto {
  constructor(private readonly dependencias: DependenciasDeConceptos) {}

  /**
   * Queda en la auditoría con cómo estaba. Los pasos que asignan conceptos a condiciones y recibos (PL-3 en adelante)
   * suman su propia revisión de uso; hoy solo lo usan otros conceptos como base de su cálculo.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws ConceptoDeSistema si es de sistema.
   * @throws ConceptoEnUso si otro concepto lo usa como base.
   */
  ejecutar(operador: Operador, conceptoId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const concepto = await conceptoExistente(repositorio, conceptoId);
      concepto.exigirEliminable();
      if (await repositorio.esBaseDeOtro(concepto.id)) throw new ConceptoEnUso();
      const anterior = await consultas.obtener(conceptoId);
      await repositorio.eliminar(concepto);
      await auditoria.registrar({
        recurso: 'planilla.conceptos',
        registroId: conceptoId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
