import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ArqueoDto } from '../../dto/arqueo.dto.js';
import { puedeVerLoEsperado, type DependenciasDeArqueos } from '../../apoyo/arqueos/dependencias-de-arqueos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class ObtenerArqueo extends CasoDeUsoConFuncion<string, ArqueoDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeArqueos) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o el operador no ve su caja. */
  protected async correr(operador: Operador, arqueoId: string): Promise<ArqueoDto> {
    return this.dependencias.consultas.obtener(arqueoId, {
      verEsperado: await puedeVerLoEsperado(this.dependencias, operador),
    });
  }
}
