import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { auditarEdicion } from '../../auditar-edicion.js';
import { datosDeAsuetoDeEmpresa } from '../../datos-de-asueto-de-empresa.js';
import type { AsuetoDeEmpresaActualizadoDto, SolicitudDeAsuetoDeEmpresa } from '../../dto/asueto-de-empresa.dto.js';
import { avisosAlInactivar } from './avisos-de-asueto-de-empresa.js';
import {
  exigirLocalidadActiva,
  asuetoDeEmpresaExistente,
  type DependenciasDeAsuetosDeEmpresa,
} from './dependencias-de-asuetos-de-empresa.js';

interface CambioDeAsuetoDeEmpresa {
  asuetoDeEmpresaId: string;
  solicitud: SolicitudDeAsuetoDeEmpresa;
}

export class ActualizarAsuetoDeEmpresa {
  constructor(private readonly dependencias: DependenciasDeAsuetosDeEmpresa) {}

  /**
   * Cambia lo escrito; inactivar o reactivar (`activo`) queda en la auditoría (cambia lo que se paga). Al inactivar un
   * asueto anual con más de un año devuelve el aviso de que puede ser condición adquirida (Código de Trabajo, art. 20).
   * @throws RecursoNoEncontrado si no existe o el operador no ve su localidad (ni la nueva, si la cambia).
   * @throws LocalidadInactiva si se pasa a una localidad inactiva.
   */
  ejecutar(
    operador: Operador,
    { asuetoDeEmpresaId, solicitud }: CambioDeAsuetoDeEmpresa,
  ): Promise<AsuetoDeEmpresaActualizadoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const asuetoDeEmpresa = await asuetoDeEmpresaExistente(repositorio, asuetoDeEmpresaId);
      const anterior = await consultas.obtener(asuetoDeEmpresaId);
      if (anterior.localidadId !== solicitud.localidadId) {
        await exigirLocalidadActiva(consultas, solicitud.localidadId);
      }
      asuetoDeEmpresa.cambiarDatos(datosDeAsuetoDeEmpresa(solicitud));
      await repositorio.guardar(asuetoDeEmpresa);
      const despues = await consultas.obtener(asuetoDeEmpresaId);
      await auditarEdicion(this.dependencias.auditoria, {
        recurso: 'planilla.asuetos-de-empresa',
        antes: anterior,
        despues,
      });
      return { ...despues, avisos: await avisosAlInactivar(consultas, { anterior, despues }) };
    });
  }
}
