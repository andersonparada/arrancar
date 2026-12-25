import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConsultasParaVender } from '../../puertos/puertos-de-ventas.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export interface DatosDelMostradorDto {
  /** En una empresa inscrita cada venta de control declara su motivo: el mostrador lo pide desde el principio. */
  pideMotivoDeControl: boolean;
  /** Dónde se puede haber emitido una factura hecha en otro sistema (venta con factura). */
  localidades: { id: string; nombre: string }[];
}

export interface LocalidadesParaVender {
  activas(): Promise<DatosDelMostradorDto['localidades']>;
}

interface Dependencias {
  guardia: GuardiaDeFunciones;
  paraVender: Pick<ConsultasParaVender, 'estaInscrita'>;
  localidades: LocalidadesParaVender;
}

/** Lo que el mostrador sabe de la empresa antes de cobrar. */
export class ObtenerDatosDelMostrador extends CasoDeUsoConFuncion<void, DatosDelMostradorDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr({ empresaId }: Operador): Promise<DatosDelMostradorDto> {
    const { paraVender, localidades } = this.dependencias;
    return {
      pideMotivoDeControl: await paraVender.estaInscrita(empresaId),
      localidades: await localidades.activas(),
    };
  }
}
