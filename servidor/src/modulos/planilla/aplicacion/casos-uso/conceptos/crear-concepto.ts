import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Concepto } from '../../../dominio/concepto.js';
import { TOPE_DE_CONCEPTOS } from '../../../dominio/datos-de-concepto.js';
import { DemasiadosConceptos } from '../../../dominio/errores-de-concepto.js';
import type { ConceptoDto, SolicitudDeConcepto } from '../../dto/concepto.dto.js';
import { exigirReferenciasValidas, type DependenciasDeConceptos } from './dependencias-de-conceptos.js';
import { SembrarConceptosDeLey } from './sembrar-conceptos-de-ley.js';

export class CrearConcepto {
  private readonly sembrar: SembrarConceptosDeLey;

  constructor(private readonly dependencias: DependenciasDeConceptos) {
    this.sembrar = new SembrarConceptosDeLey(dependencias.repositorio);
  }

  /**
   * Crea un concepto propio de la empresa (los de ley se siembran solos). Copia las afectaciones de su naturaleza.
   * @throws ConceptoInvalido, NaturalezaNoAdmiteTipo, NaturalezaDeSistema o ReferenciaDeProductividadRequerida si no cumple las reglas.
   * @throws FormulaInvalida si la fórmula no se puede analizar o nombra un concepto que no existe.
   * @throws FormulaConCiclo si las bases o la fórmula cierran un círculo.
   * @throws DemasiadosConceptos si la empresa llegó al tope.
   * @throws RecursoDuplicado si repite el código o el nombre.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeConcepto): Promise<ConceptoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const concepto = Concepto.crear(Identificador.desde(operador.empresaId), solicitud);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.sembrar.ejecutar(operador);
      if ((await repositorio.contar()) >= TOPE_DE_CONCEPTOS) throw new DemasiadosConceptos(TOPE_DE_CONCEPTOS);
      await exigirReferenciasValidas(repositorio, concepto);
      await repositorio.agregar(concepto);
      return consultas.obtener(concepto.id.valor);
    });
  }
}
