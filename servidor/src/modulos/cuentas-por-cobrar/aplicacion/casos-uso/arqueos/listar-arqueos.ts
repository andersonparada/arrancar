import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ArqueoDto, FiltroDeArqueos } from '../../dto/arqueo.dto.js';
import { puedeVerLoEsperado, type DependenciasDeArqueos } from './dependencias-de-arqueos.js';

export class ListarArqueos {
  constructor(private readonly dependencias: DependenciasDeArqueos) {}

  /** Los arqueos de las cajas que el operador ve; lo esperado de un arqueo ciego solo lo ve quien tiene el permiso. */
  ejecutar(operador: Operador, filtro: FiltroDeArqueos): Promise<ArqueoDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () =>
      this.dependencias.consultas.listar(filtro, {
        verEsperado: await puedeVerLoEsperado(this.dependencias, operador),
      }),
    );
  }
}
