import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeConceptoDeCaja } from '../../datos-de-concepto-de-caja.js';
import type { ConceptoDeCajaDto, SolicitudDeConceptoDeCaja } from '../../dto/concepto-de-caja.dto.js';
import {
  conceptoDeCajaExistente,
  type DependenciasDeConceptosDeCaja,
} from '../../apoyo/conceptos-de-caja/dependencias-de-conceptos-de-caja.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface CambioDeConceptoDeCaja {
  conceptoDeCajaId: string;
  solicitud: SolicitudDeConceptoDeCaja;
}

export class ActualizarConceptoDeCaja extends CasoDeUsoConFuncion<CambioDeConceptoDeCaja, ConceptoDeCajaDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeConceptosDeCaja) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  protected async correr(
    operador: Operador,
    { conceptoDeCajaId, solicitud }: CambioDeConceptoDeCaja,
  ): Promise<ConceptoDeCajaDto> {
    const { repositorio, consultas } = this.dependencias;
    const conceptoDeCaja = await conceptoDeCajaExistente(repositorio, conceptoDeCajaId);
    const anterior = await consultas.obtener(conceptoDeCajaId);
    conceptoDeCaja.cambiarDatos(datosDeConceptoDeCaja(solicitud));
    await repositorio.guardar(conceptoDeCaja);
    await auditarCambioDeEstado(this.dependencias.auditoria, {
      recurso: 'cuentas-por-cobrar.conceptos-de-caja',
      registroId: conceptoDeCajaId,
      anterior,
      activoAntes: anterior.activo,
      activoDespues: solicitud.activo,
    });
    return consultas.obtener(conceptoDeCajaId);
  }
}
