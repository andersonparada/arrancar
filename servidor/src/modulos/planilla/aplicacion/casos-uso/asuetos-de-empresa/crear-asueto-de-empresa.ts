import { avisosDeDescanso } from './aviso-de-descanso.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { AsuetoDeEmpresa } from '../../../dominio/asueto-de-empresa.js';
import { datosDeAsuetoDeEmpresa } from '../../datos-de-asueto-de-empresa.js';
import type { AsuetoDeEmpresaActualizadoDto, SolicitudDeAsuetoDeEmpresa } from '../../dto/asueto-de-empresa.dto.js';
import { exigirLocalidadActiva, type DependenciasDeAsuetosDeEmpresa } from './dependencias-de-asuetos-de-empresa.js';

export class CrearAsuetoDeEmpresa {
  constructor(private readonly dependencias: DependenciasDeAsuetosDeEmpresa) {}

  /**
   * @throws RecursoNoEncontrado si la localidad no existe o el operador no la ve.
   * @throws LocalidadInactiva si la localidad está inactiva.
   * @throws AsuetoDeEmpresaInvalido si la fecha no corresponde a su repetición.
   * @throws RecursoDuplicado si la localidad ya tiene su asueto anual o un asueto en esa fecha.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeAsuetoDeEmpresa): Promise<AsuetoDeEmpresaActualizadoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const asuetoDeEmpresa = AsuetoDeEmpresa.crear(
      Identificador.desde(operador.empresaId),
      datosDeAsuetoDeEmpresa(solicitud),
    );
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirLocalidadActiva(consultas, solicitud.localidadId);
      await repositorio.agregar(asuetoDeEmpresa);
      const creado = await consultas.obtener(asuetoDeEmpresa.id.valor);
      return { ...creado, avisos: await avisosDeDescanso(this.dependencias, operador, solicitud) };
    });
  }
}
