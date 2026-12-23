import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { BaseDeLaCosecha } from '../../../dominio/base-de-la-cosecha.js';
import { baseDelContrato, type BaseDelContrato } from '../../../dominio/base-del-contrato.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { cosechadoPorArticulo } from '../../../dominio/lo-cosechado.js';
import type { ContratosDeRenta, CosechadoParaRenta, RentasDelCiclo } from '../../puertos/renta-en-especie.js';
import { ContratosDelCierre } from './contratos-del-cierre.js';

export interface PedidoDelDevengo {
  ciclo: Ciclo;
  contrato: ContratoDeRenta;
  articuloId: string;
  hoy: string;
  /** La base vigente de la empresa, para el ciclo que todavía no copió la suya. */
  baseVigente: BaseDeLaCosecha;
}

/** Lo cosechado que cuenta para el contrato al anotar la renta a mano: la misma cuenta del cierre. */
export class CosechadoDelDevengo {
  private readonly delCierre: ContratosDelCierre;

  constructor(
    private readonly dependencias: {
      contratos: ContratosDeRenta;
      rentas: RentasDelCiclo;
      cosechado: CosechadoParaRenta;
    },
  ) {
    this.delCierre = new ContratosDelCierre(dependencias);
  }

  async de(operador: Operador, pedido: PedidoDelDevengo): Promise<BaseDelContrato> {
    const { ciclo, contrato, articuloId, hoy } = pedido;
    const porArticulo = cosechadoPorArticulo(await this.dependencias.cosechado.delCiclo(ciclo.id.valor));
    const otros = await this.delCierre.enPorcentaje(operador, { ciclo, fecha: hoy, cosechas: porArticulo });
    return baseDelContrato(contrato, {
      contratos: [contrato, ...otros.filter((otro) => otro.contratoId !== contrato.contratoId)],
      cosechas: porArticulo.get(articuloId)?.dias ?? [],
      parcelas: ciclo.instantanea().parcelas,
      base: ciclo.baseDeLaCosecha ?? pedido.baseVigente,
      hayCosechas: porArticulo.size > 0,
    });
  }
}
