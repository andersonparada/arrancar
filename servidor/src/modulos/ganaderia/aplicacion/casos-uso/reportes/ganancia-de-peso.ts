import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avanceDelLote } from '../../../dominio/avance-de-peso.js';
import { exigirListaCompleta, exigirPeriodo } from '../../../dominio/errores-de-reportes.js';
import { gananciaPorAnimal, type GananciaDelAnimal } from '../../../dominio/ganancia-de-peso.js';
import type { LoteConAvanceDto } from '../../dto/lote.dto.js';
import type { DependenciasDeReportes, ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeGananciaDePeso {
  desde: string;
  hasta: string;
  loteId?: string | undefined;
  categoria?: string | undefined;
}

export interface GananciaDePesoDto {
  desde: string;
  hasta: string;
  /** Cada animal con pesajes en el período: del primero al último. */
  animales: GananciaDelAnimal[];
  /** Los lotes abiertos con su avance contra el plan de levante (el último peso y su meta, a hoy). */
  lotes: LoteConAvanceDto[];
  /** El operador no ve todas las fincas: el encabezado dice «Solo las fincas asignadas» (§13). */
  soloFincasAsignadas: boolean;
}

/** Con más pesajes que esto el reporte se rechaza (pida un lote, una categoría o un período más corto). */
const MAXIMO_DE_PESAJES = 20000;

/** Reporte «Ganancia de peso» (§13): ganancia diaria por animal y por lote, y avance de los planes de levante. */
export class GananciaDePesoReporte implements ReporteDeGanaderia<FiltroDeGananciaDePeso, GananciaDePesoDto> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, filtro: FiltroDeGananciaDePeso): Promise<GananciaDePesoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirPeriodo(filtro.desde, filtro.hasta);
      const leidos = await consultas.pesajesDelPeriodo({ ...filtro, limite: MAXIMO_DE_PESAJES + 1 });
      const pesajes = exigirListaCompleta(leidos, MAXIMO_DE_PESAJES, 'pesajes');
      return {
        desde: filtro.desde,
        hasta: filtro.hasta,
        animales: gananciaPorAnimal(pesajes),
        lotes: await this.lotes(filtro),
        soloFincasAsignadas: await consultas.alcanceLimitado(),
      };
    });
  }

  private async lotes({ loteId }: FiltroDeGananciaDePeso): Promise<LoteConAvanceDto[]> {
    const { lotes, pesos } = this.dependencias;
    const abiertos = (await lotes.listar({ estado: 'abierto' })).filter((lote) => !loteId || lote.id === loteId);
    const recientes = await pesos.deLosLotes(abiertos.map((lote) => lote.id));
    return abiertos.map((lote) => {
      const { fecha, pesoKg, ...resto } = avanceDelLote(recientes[lote.id] ?? [], lote);
      return { ...lote, avance: { ...resto, pesoPromedioKg: pesoKg, fechaDelUltimoPeso: fecha } };
    });
  }
}
