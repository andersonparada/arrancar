import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConceptoDto, SolicitudDeAjusteDeAfectaciones } from '../../dto/concepto.dto.js';
import { conceptoExistente, type DependenciasDeConceptos } from './dependencias-de-conceptos.js';

interface AjusteDeConcepto {
  conceptoId: string;
  solicitud: SolicitudDeAjusteDeAfectaciones;
}

export class AjustarAfectaciones {
  constructor(private readonly dependencias: DependenciasDeConceptos) {}

  /**
   * Ajusta a mano lo que afecta un concepto propio, con su motivo; el concepto queda marcado como ajustado y el cambio
   * en la auditoría permanente con el antes y el después. Si las afectaciones vuelven a ser las de su naturaleza, el
   * ajuste se borra.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws AfectacionDeSistema si es de sistema.
   * @throws ConceptoInvalido si el motivo no lleva de 10 a 300 caracteres.
   */
  ejecutar(operador: Operador, { conceptoId, solicitud }: AjusteDeConcepto): Promise<ConceptoDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const concepto = await conceptoExistente(repositorio, conceptoId);
      const antes = await consultas.obtener(conceptoId);
      concepto.ajustarAfectaciones(solicitud.afectaciones, solicitud.motivo);
      await repositorio.guardar(concepto);
      const despues = await consultas.obtener(conceptoId);
      await auditoria.registrar({
        recurso: 'planilla.conceptos',
        registroId: conceptoId,
        accion: 'corregir',
        anterior: { antes, despues },
        motivo: solicitud.motivo.trim(),
      });
      return despues;
    });
  }
}
