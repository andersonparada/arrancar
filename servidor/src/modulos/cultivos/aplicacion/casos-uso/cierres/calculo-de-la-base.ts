import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { BaseDeLaCosecha } from '../../../dominio/base-de-la-cosecha.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { contratoCubre } from '../../../dominio/cobertura-de-contrato.js';
import {
  cosechadoDelContrato,
  type CosechaDelDia,
  type CosechadoDeUnContrato,
} from '../../../dominio/cosechas-por-contrato.js';
import { aTexto } from '../../../dominio/reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from '../../../dominio/renta-en-especie.js';
import type { ContratosDeRenta, CosechadoParaRenta, RentasDelCiclo } from '../../puertos/renta-en-especie.js';

export interface DependenciasDelCalculoDeLaBase {
  rentas: RentasDelCiclo;
  contratos: ContratosDeRenta;
  cosechado: CosechadoParaRenta;
}

/** Lo cosechado que cuenta para un contrato, con lo necesario para explicar la cuenta. */
export interface BaseDelContrato extends CosechadoDeUnContrato {
  /** La base que usa el ciclo (la copiada con su primera cosecha o, sin cosechas, la vigente). */
  base: BaseDeLaCosecha;
  cosechadoDelCiclo: string;
  sinParcela: string;
  /** Si el contrato cubre algunas de las parcelas del ciclo y no todas. */
  cubreSoloParte: boolean;
}

export interface PedidoDeLaBase {
  ciclo: Ciclo;
  contrato: ContratoDeRenta;
  /** Los contratos de las parcelas del ciclo (`contratosDelCiclo`). */
  contratos: readonly ContratoDeRenta[];
  articuloId: string;
  /** La base vigente de la empresa, para el ciclo que todavía no copió la suya. */
  baseVigente: BaseDeLaCosecha;
}

const sumar = (cosechas: readonly CosechaDelDia[]): string =>
  aTexto(cosechas.reduce((suma, cosecha) => suma + cantidadEnDiezmilesimas(cosecha.cantidad), 0n));

/**
 * La única cuenta de lo cosechado de cada contrato, para anotar la renta, cerrar, anular una cosecha y avisar
 * (`diseno-cultivos.md`, CU-7h).
 */
export class CalculoDeLaBase {
  constructor(private readonly dependencias: DependenciasDelCalculoDeLaBase) {}

  /** De la siembra (real o planeada) a la última cosecha del producto principal; sin cosechas, hasta `fecha`. */
  private async vidaDelCiclo(ciclo: Ciclo, fecha: string): Promise<{ desde: string; hasta: string }> {
    const { rentas, cosechado } = this.dependencias;
    const { id, cultivoId, fechaDeSiembra, fechaDeSiembraPlaneada } = ciclo.instantanea();
    const desde = fechaDeSiembra ?? fechaDeSiembraPlaneada;
    const principal = await rentas.principalDelCultivo(cultivoId);
    const dias = principal ? await cosechado.porFecha({ cicloId: id.valor, articuloId: principal.articuloId }) : [];
    const ultima = dias.at(-1)?.fecha ?? fecha;
    return { desde, hasta: ultima < desde ? desde : ultima };
  }

  /** Los contratos en porcentaje de las parcelas del ciclo que rigieron en su vida, más los que ya tienen devengos en él. */
  async contratosDelCiclo(operador: Operador, entrada: { ciclo: Ciclo; fecha: string }): Promise<ContratoDeRenta[]> {
    const { contratos, rentas } = this.dependencias;
    const { ciclo, fecha } = entrada;
    const parcelaIds = ciclo.instantanea().parcelas.map((parcela) => parcela.parcelaId);
    const { desde, hasta } = await this.vidaDelCiclo(ciclo, fecha);
    const deLasParcelas = await contratos.enEspecieDeParcelas(operador, { parcelaIds, fecha: desde, hasta });
    const conocidos = new Set(deLasParcelas.map((contrato) => contrato.contratoId));
    const conDevengos = (await rentas.contratosConDevengos(ciclo.id.valor)).filter((id) => !conocidos.has(id));
    const demas = await Promise.all(conDevengos.map((id) => contratos.obtener(operador, id)));
    return [...deLasParcelas, ...demas].filter((contrato) => contrato.formaDeRenta === 'especie_porcentaje');
  }

  /** Lo que cuenta para el contrato; con el total nulo si el ciclo no tiene ninguna cosecha vigente. */
  async delContrato(pedido: PedidoDeLaBase): Promise<BaseDelContrato> {
    const { ciclo, contrato, contratos, articuloId } = pedido;
    const cicloId = ciclo.id.valor;
    const { cosechado } = this.dependencias;
    const cosechas = await cosechado.porFecha({ cicloId, articuloId });
    const { parcelas } = ciclo.instantanea();
    const base = ciclo.baseDeLaCosecha ?? pedido.baseVigente;
    const resultado = cosechadoDelContrato(contrato, { contratos, cosechas, parcelas, base });
    const cubiertas = parcelas.filter((parcela) => contratoCubre(contrato, parcela.parcelaId)).length;
    return {
      ...resultado,
      total: resultado.total ?? ((await cosechado.hayCosechas(cicloId)) ? aTexto(0n) : null),
      base,
      cosechadoDelCiclo: sumar(cosechas),
      sinParcela: sumar(cosechas.filter((cosecha) => cosecha.parcelaId === null)),
      cubreSoloParte: cubiertas > 0 && cubiertas < parcelas.length,
    };
  }
}
