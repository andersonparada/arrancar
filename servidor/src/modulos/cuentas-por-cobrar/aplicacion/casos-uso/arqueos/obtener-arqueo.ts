import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ArqueoDto } from '../../dto/arqueo.dto.js';
import { puedeVerLoEsperado, type DependenciasDeArqueos } from './dependencias-de-arqueos.js';

export class ObtenerArqueo {
  constructor(private readonly dependencias: DependenciasDeArqueos) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no ve su caja. */
  ejecutar(operador: Operador, arqueoId: string): Promise<ArqueoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () =>
      this.dependencias.consultas.obtener(arqueoId, {
        verEsperado: await puedeVerLoEsperado(this.dependencias, operador),
      }),
    );
  }
}
