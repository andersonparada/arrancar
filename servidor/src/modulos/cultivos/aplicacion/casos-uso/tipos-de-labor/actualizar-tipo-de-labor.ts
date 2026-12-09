import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeTipoDeLabor } from '../../datos-de-tipo-de-labor.js';
import type { TipoDeLaborDto, SolicitudDeTipoDeLabor } from '../../dto/tipo-de-labor.dto.js';
import { tipoDeLaborExistente, type DependenciasDeTiposDeLabor } from './dependencias-de-tipos-de-labor.js';

interface CambioDeTipoDeLabor {
  tipoDeLaborId: string;
  solicitud: SolicitudDeTipoDeLabor;
}

export class ActualizarTipoDeLabor {
  constructor(private readonly dependencias: DependenciasDeTiposDeLabor) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, { tipoDeLaborId, solicitud }: CambioDeTipoDeLabor): Promise<TipoDeLaborDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const tipoDeLabor = await tipoDeLaborExistente(repositorio, tipoDeLaborId);
      await consultas.exigirReferencias(solicitud);
      const anterior = await consultas.obtener(tipoDeLaborId);
      tipoDeLabor.cambiarDatos(datosDeTipoDeLabor(solicitud));
      await repositorio.guardar(tipoDeLabor);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'cultivos.tipos-de-labor',
        registroId: tipoDeLaborId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(tipoDeLaborId);
    });
  }
}
