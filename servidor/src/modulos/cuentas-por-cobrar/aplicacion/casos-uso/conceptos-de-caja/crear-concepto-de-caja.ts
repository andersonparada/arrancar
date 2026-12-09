import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ConceptoDeCaja } from '../../../dominio/concepto-de-caja.js';
import { datosDeConceptoDeCaja } from '../../datos-de-concepto-de-caja.js';
import type { ConceptoDeCajaDto, SolicitudDeConceptoDeCaja } from '../../dto/concepto-de-caja.dto.js';
import type { DependenciasDeConceptosDeCaja } from './dependencias-de-conceptos-de-caja.js';
import { SembrarConceptosDeCaja } from './sembrar-conceptos-de-caja.js';

export class CrearConceptoDeCaja {
  constructor(private readonly dependencias: DependenciasDeConceptosDeCaja) {}

  /**
   * @throws ConceptoDeCajaInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si repite un dato que debe ser único.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeConceptoDeCaja): Promise<ConceptoDeCajaDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const conceptoDeCaja = ConceptoDeCaja.crear(
      Identificador.desde(operador.empresaId),
      datosDeConceptoDeCaja(solicitud),
    );
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await new SembrarConceptosDeCaja(this.dependencias).ejecutar(operador);
      await repositorio.agregar(conceptoDeCaja);
      return consultas.obtener(conceptoDeCaja.id.valor);
    });
  }
}
