import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsuetoDeEmpresaDto } from '../../dto/asueto-de-empresa.dto.js';
import type { DependenciasDeAsuetosDeEmpresa } from './dependencias-de-asuetos-de-empresa.js';

export class ObtenerAsuetoDeEmpresa {
  constructor(private readonly dependencias: Pick<DependenciasDeAsuetosDeEmpresa, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, asuetoDeEmpresaId: string): Promise<AsuetoDeEmpresaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(asuetoDeEmpresaId));
  }
}
