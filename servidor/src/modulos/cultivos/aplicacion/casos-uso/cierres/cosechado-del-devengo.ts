import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { BaseDeLaCosecha } from '../../../dominio/base-de-la-cosecha.js';
import { baseDelContrato, type BaseDelContrato } from '../../../dominio/base-del-contrato.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { cosechadoPorArticulo } from '../../../dominio/lo-cosechado.js';
import type { CosechadoParaRenta } from '../../puertos/renta-en-especie.js';

export interface PedidoDelDevengo {
  ciclo: Ciclo;
  /** Leído con las parcelas del ciclo: sin ellas no dice en qué días manda en cada una. */
  contrato: ContratoDeRenta;
  articuloId: string;
  /** La base vigente de la empresa, para el ciclo que todavía no copió la suya. */
  baseVigente: BaseDeLaCosecha;
}

/** Lo cosechado que cuenta para el contrato al anotar la renta a mano: la misma cuenta del cierre. */
export class CosechadoDelDevengo {
  constructor(private readonly dependencias: { cosechado: CosechadoParaRenta }) {}

  async de(pedido: PedidoDelDevengo): Promise<BaseDelContrato> {
    const { ciclo, contrato, articuloId } = pedido;
    const porArticulo = cosechadoPorArticulo(await this.dependencias.cosechado.delCiclo(ciclo.id.valor));
    return baseDelContrato(contrato, {
      cosechas: porArticulo.get(articuloId)?.dias ?? [],
      parcelas: ciclo.instantanea().parcelas,
      base: ciclo.baseDeLaCosecha ?? pedido.baseVigente,
      hayCosechas: porArticulo.size > 0,
    });
  }
}
