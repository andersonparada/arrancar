import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConsultasParaVender } from '../../puertos/puertos-de-ventas.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export interface DatosDelMostradorDto {
  /** En una empresa inscrita cada venta de control declara su motivo: el mostrador lo pide desde el principio. */
  pideMotivoDeControl: boolean;
}

interface Dependencias {
  guardia: GuardiaDeFunciones;
  paraVender: Pick<ConsultasParaVender, 'estaInscrita'>;
}

/** Lo que el mostrador sabe de la empresa antes de cobrar. */
export class ObtenerDatosDelMostrador extends CasoDeUsoConFuncion<void, DatosDelMostradorDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr({ empresaId }: Operador): Promise<DatosDelMostradorDto> {
    return { pideMotivoDeControl: await this.dependencias.paraVender.estaInscrita(empresaId) };
  }
}
