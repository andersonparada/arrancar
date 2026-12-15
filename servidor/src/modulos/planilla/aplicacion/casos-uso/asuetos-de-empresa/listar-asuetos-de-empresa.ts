import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsuetoDeEmpresaDto } from '../../dto/asueto-de-empresa.dto.js';
import type { DependenciasDeAsuetosDeEmpresa } from './dependencias-de-asuetos-de-empresa.js';

/** Las asuetos de la empresa de la empresa, ordenados por nombre. */
export class ListarAsuetosDeEmpresa {
  constructor(private readonly dependencias: Pick<DependenciasDeAsuetosDeEmpresa, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador): Promise<AsuetoDeEmpresaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}
