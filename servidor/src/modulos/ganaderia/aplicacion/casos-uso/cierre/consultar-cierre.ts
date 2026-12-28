import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDelCierreDto } from '../../dto/cierre.dto.js';
import type { InicioDeLaEmpresaDeGanaderia } from '../../puertos/inicio-de-la-empresa.js';
import { estadoDelCierre, type DependenciasDelCierre } from './dependencias-del-cierre.js';

type Lectura = Pick<DependenciasDelCierre, 'unidadDeTrabajo' | 'cierres'> & { inicio: InicioDeLaEmpresaDeGanaderia };

export class ConsultarCierre {
  constructor(private readonly dependencias: Lectura) {}

  /** La fecha de cierre vigente, su historial (lo más reciente primero) y desde cuándo registra la empresa. */
  async ejecutar(operador: Operador): Promise<EstadoDelCierreDto> {
    const { unidadDeTrabajo, cierres, inicio } = this.dependencias;
    const fechaDeInicio = await inicio.fecha(operador);
    const estado = await unidadDeTrabajo.ejecutar(operador, () => estadoDelCierre(cierres));
    return { ...estado, fechaDeInicio };
  }
}
