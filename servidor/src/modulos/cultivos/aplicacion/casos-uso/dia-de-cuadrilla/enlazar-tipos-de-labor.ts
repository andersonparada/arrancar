import type * as contrato from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { EnlacesDeTiposDeLabor } from '../../puertos/labores-del-dia.js';

/** Los tipos de labor que todavía no tienen su labor en Planilla, y su enlace. */
export class EnlacesConPlanilla {
  constructor(private readonly enlaces: EnlacesDeTiposDeLabor) {}

  sinEnlace(): Promise<contrato.TipoDeLaborSinEnlace[]> {
    return this.enlaces.sinEnlace();
  }

  async conPlanilla(seDice: boolean): Promise<contrato.EnlacesConLasLaboresDePlanilla> {
    return { seDice, libres: await this.enlaces.sinEnlace(), enlazados: await this.enlaces.enlazados() };
  }

  async enlazar(pares: contrato.EnlaceDeTipoDeLabor[]): Promise<{ enlazados: number }> {
    let enlazados = 0;
    for (const { tipoDeLaborId, laborId } of pares) {
      if (await this.enlaces.enlazar(tipoDeLaborId, laborId)) enlazados += 1;
    }
    return { enlazados };
  }
}
