import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { claseSugerida, type ClaseDeRecibo } from '../../../dominio/cobros/clases-de-recibo.js';
import type { ClasesDeFormasActivas } from '../../puertos/puertos-de-cobros.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export interface ClaseDeReciboSugeridaDto {
  claseSugerida: ClaseDeRecibo | null;
}

/** La clase de recibo que viene marcada al cobrar un anticipo en la oficina (§24.8-I). */
export class ObtenerClaseDeReciboSugerida extends CasoDeUsoConFuncion<void, ClaseDeReciboSugeridaDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: { guardia: GuardiaDeFunciones; formas: ClasesDeFormasActivas }) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador): Promise<ClaseDeReciboSugeridaDto> {
    return { claseSugerida: claseSugerida(await this.dependencias.formas.clases()) };
  }
}
