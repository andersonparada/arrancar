import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { auditarEdicion } from '../../auditar-edicion.js';
import type { ConceptoDto, SolicitudDeConcepto } from '../../dto/concepto.dto.js';
import { conceptoExistente, exigirBasesValidas, type DependenciasDeConceptos } from './dependencias-de-conceptos.js';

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
   * @throws FormulaConCiclo si las bases que suma cierran un círculo.
   */
  ejecutar(operador: Operador, { conceptoId, solicitud }: CambioDeConcepto): Promise<ConceptoDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const concepto = await conceptoExistente(repositorio, conceptoId);
      const antes = await consultas.obtener(conceptoId);
      concepto.cambiarDatos(solicitud);
      await exigirBasesValidas(repositorio, concepto);
      await repositorio.guardar(concepto);
      const despues = await consultas.obtener(conceptoId);
      await auditarEdicion(auditoria, { recurso: 'planilla.conceptos', antes, despues });
      return despues;
    });
  }
}
