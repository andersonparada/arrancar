import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ConceptoDeCaja } from '../../../dominio/concepto-de-caja.js';
import { datosDeConceptoDeCaja } from '../../datos-de-concepto-de-caja.js';
import type { ConceptoDeCajaDto, SolicitudDeConceptoDeCaja } from '../../dto/concepto-de-caja.dto.js';
import type { DependenciasDeConceptosDeCaja } from '../../apoyo/conceptos-de-caja/dependencias-de-conceptos-de-caja.js';
import { SembrarConceptosDeCaja } from '../../apoyo/conceptos-de-caja/sembrar-conceptos-de-caja.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class CrearConceptoDeCaja extends CasoDeUsoConFuncion<SolicitudDeConceptoDeCaja, ConceptoDeCajaDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeConceptosDeCaja) {
    super(dependencias.guardia);
  }

  /**
   * @throws ConceptoDeCajaInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si repite un dato que debe ser único.
   */
  protected async correr(operador: Operador, solicitud: SolicitudDeConceptoDeCaja): Promise<ConceptoDeCajaDto> {
    const { repositorio, consultas } = this.dependencias;
    const conceptoDeCaja = ConceptoDeCaja.crear(
      Identificador.desde(operador.empresaId),
      datosDeConceptoDeCaja(solicitud),
    );
    await new SembrarConceptosDeCaja(this.dependencias).ejecutar(operador);
    await repositorio.agregar(conceptoDeCaja);
    return consultas.obtener(conceptoDeCaja.id.valor);
  }
}
