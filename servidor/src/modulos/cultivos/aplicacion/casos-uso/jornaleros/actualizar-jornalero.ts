import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeJornalero } from '../../datos-de-jornalero.js';
import type { JornaleroDto, SolicitudDeJornalero } from '../../dto/jornalero.dto.js';
import { exigirTercero, jornaleroExistente, type DependenciasDeJornaleros } from './dependencias-de-jornaleros.js';

interface CambioDeJornalero {
  jornaleroId: string;
  solicitud: SolicitudDeJornalero;
}

export class ActualizarJornalero {
  constructor(private readonly dependencias: DependenciasDeJornaleros) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, { jornaleroId, solicitud }: CambioDeJornalero): Promise<JornaleroDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const jornalero = await jornaleroExistente(repositorio, jornaleroId);
      await exigirTercero(this.dependencias.terceros, solicitud.terceroId);
      const anterior = await consultas.obtener(jornaleroId);
      jornalero.cambiarDatos(datosDeJornalero(solicitud));
      await repositorio.guardar(jornalero);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'cultivos.jornaleros',
        registroId: jornaleroId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      const actual = await consultas.obtener(jornaleroId);
      await this.auditarCambioDeAfiliacion(anterior, actual);
      return actual;
    });
  }

  /** Cambiar la afiliación cambia la carga de las labores futuras, así que consta con el antes y el después (§22.1). */
  private async auditarCambioDeAfiliacion(anterior: JornaleroDto, actual: JornaleroDto): Promise<void> {
    if (anterior.afiliadoIgss === actual.afiliadoIgss) return;
    await this.dependencias.auditoria.registrar({
      recurso: 'cultivos.jornaleros',
      registroId: actual.id,
      accion: 'corregir',
      anterior: { antes: anterior, despues: actual },
    });
  }
}
