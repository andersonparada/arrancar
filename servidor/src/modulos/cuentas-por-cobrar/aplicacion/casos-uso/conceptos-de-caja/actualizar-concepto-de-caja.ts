import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeConceptoDeCaja } from '../../datos-de-concepto-de-caja.js';
import type { ConceptoDeCajaDto, SolicitudDeConceptoDeCaja } from '../../dto/concepto-de-caja.dto.js';
import { conceptoDeCajaExistente, type DependenciasDeConceptosDeCaja } from './dependencias-de-conceptos-de-caja.js';

interface CambioDeConceptoDeCaja {
  conceptoDeCajaId: string;
  solicitud: SolicitudDeConceptoDeCaja;
}

export class ActualizarConceptoDeCaja {
  constructor(private readonly dependencias: DependenciasDeConceptosDeCaja) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, { conceptoDeCajaId, solicitud }: CambioDeConceptoDeCaja): Promise<ConceptoDeCajaDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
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
    });
  }
}
