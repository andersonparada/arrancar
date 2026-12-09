import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ConceptoEnUso } from '../../../dominio/errores-de-concepto.js';
import { auditarEdicion } from '../../auditar-edicion.js';
import type { ConceptoDto, SolicitudDeConcepto } from '../../dto/concepto.dto.js';
import {
  conceptoExistente,
  exigirReferenciasValidas,
  type DependenciasDeConceptos,
} from './dependencias-de-conceptos.js';

interface CambioDeConcepto {
  conceptoId: string;
  solicitud: SolicitudDeConcepto;
}

export class EditarConcepto {
  constructor(private readonly dependencias: DependenciasDeConceptos) {}

  /**
   * Cambia lo escrito; inactivar o reactivar (`activo`) también. Todo cambio queda en la auditoría permanente con el
   * antes y el después (cambia lo que se paga).
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws ConceptoDeSistema si intenta cambiar lo protegido de uno de sistema.
   * @throws ConceptoInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws FormulaInvalida si la fórmula no se puede analizar o nombra un concepto que no existe.
   * @throws FormulaConCiclo si las bases o la fórmula cierran un círculo.
   * @throws ConceptoEnUso si cambia el código de un concepto que una fórmula nombra.
   */
  ejecutar(operador: Operador, { conceptoId, solicitud }: CambioDeConcepto): Promise<ConceptoDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const concepto = await conceptoExistente(repositorio, conceptoId);
      const antes = await consultas.obtener(conceptoId);
      if (solicitud.codigo !== antes.codigo && (await repositorio.esUsadoEnFormulas(concepto.id))) {
        throw new ConceptoEnUso(
          'Una fórmula nombra este concepto por su código: cambie la fórmula antes de cambiar el código.',
        );
      }
      concepto.cambiarDatos(solicitud);
      await exigirReferenciasValidas(repositorio, concepto);
      await repositorio.guardar(concepto);
      const despues = await consultas.obtener(conceptoId);
      await auditarEdicion(auditoria, { recurso: 'planilla.conceptos', antes, despues });
      return despues;
    });
  }
}
