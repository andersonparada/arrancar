import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeRubro } from '../../datos-de-rubro.js';
import type { RubroDto, SolicitudDeRubro } from '../../dto/rubro.dto.js';
import { rubroExistente, type DependenciasDeRubros } from './dependencias-de-rubros.js';

interface CambioDeRubro {
  rubroId: string;
  solicitud: SolicitudDeRubro;
}

export class ActualizarRubro {
  constructor(private readonly dependencias: DependenciasDeRubros) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, { rubroId, solicitud }: CambioDeRubro): Promise<RubroDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const rubro = await rubroExistente(repositorio, rubroId);
      const anterior = await consultas.obtener(rubroId);
      rubro.cambiarDatos(datosDeRubro(solicitud));
      await repositorio.guardar(rubro);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'presupuestos.rubros',
        registroId: rubroId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(rubroId);
    });
  }
}
