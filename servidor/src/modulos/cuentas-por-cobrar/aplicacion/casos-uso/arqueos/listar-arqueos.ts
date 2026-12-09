import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ArqueoDto, FiltroDeArqueos } from '../../dto/arqueo.dto.js';
import { puedeVerLoEsperado, type DependenciasDeArqueos } from '../../apoyo/arqueos/dependencias-de-arqueos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class ListarArqueos extends CasoDeUsoConFuncion<FiltroDeArqueos, ArqueoDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeArqueos) {
    super(dependencias.guardia);
  }

  /** Los arqueos de las cajas que el operador ve; lo esperado de un arqueo ciego solo lo ve quien tiene el permiso. */
  protected async correr(operador: Operador, filtro: FiltroDeArqueos): Promise<ArqueoDto[]> {
    return this.dependencias.consultas.listar(filtro, {
      verEsperado: await puedeVerLoEsperado(this.dependencias, operador),
    });
  }
}
