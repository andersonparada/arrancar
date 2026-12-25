import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { repartirElRecibo, type RepartoDelRecibo } from '../dominio/reparto/repartir-el-recibo.js';
import { SIN_TRABAJO, type ReciboPorRepartir } from '../dominio/reparto/tipos.js';
import { sumarDias } from '../dominio/periodos-de-planilla.js';
import type { LaboresEnCultivos } from './puertos/labores-en-cultivos.js';
import type { LecturasDelReparto } from './puertos/puertos-del-reparto.js';

/** Las semanas que cruzan el período empiezan antes: el séptimo y el asueto miran hasta dos semanas atrás. */
const DIAS_ANTES = 14;

export interface ReciboDeUnaPersona {
  trabajadorId: string;
  recibo: ReciboPorRepartir;
}

/** Reparte los recibos entre las tarjetas de los días de cuadrilla y el destino de cada persona (PL-11a). */
export class RepartidorDeCostos {
  constructor(
    private readonly lecturas: LecturasDelReparto,
    private readonly cultivos: Pick<LaboresEnCultivos, 'activo'>,
  ) {}

  /** Uno por recibo, en el mismo orden. */
  async repartir(
    operador: Operador,
    { planillaId, recibos }: { planillaId: string; recibos: readonly ReciboDeUnaPersona[] },
  ): Promise<RepartoDelRecibo[]> {
    if (recibos.length === 0) return [];
    const desde = recibos.map(({ recibo }) => recibo.periodo.desde).sort()[0]!;
    const hasta = recibos.map(({ recibo }) => recibo.periodo.hasta).sort()[recibos.length - 1]!;
    const trabajos = await this.lecturas.trabajoDe({
      planillaId,
      trabajadorIds: [...new Set(recibos.map(({ trabajadorId }) => trabajadorId))],
      desde: sumarDias(desde, -DIAS_ANTES),
      hasta,
      novedadIds: recibos.flatMap(({ recibo }) => recibo.lineas.flatMap(({ novedadId }) => novedadId ?? [])),
    });
    const conCultivos = await this.cultivos.activo(operador);
    return recibos.map(({ trabajadorId, recibo }) =>
      repartirElRecibo(recibo, { trabajo: trabajos.get(trabajadorId) ?? SIN_TRABAJO, conCultivos }),
    );
  }
}
