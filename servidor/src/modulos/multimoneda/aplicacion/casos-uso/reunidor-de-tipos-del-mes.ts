import type { PartidaEnMonedaExtranjera } from '../../../core/contratos/multimoneda.contratos.js';
import { TipoDeCierreFaltante } from '../../dominio/errores.js';
import { diaAnterior } from '../../dominio/metodos/hechos-de-partida.js';
import type { TiposDeLaMoneda } from '../../dominio/metodos/metodo-de-diferencial.js';
import type { RangoDeFechas, TipoDelDia, TiposDelDia } from '../puertos/puertos-del-diferencial.js';

/** Un tipo de cierre que se usó, para el pie del reporte. */
export interface TipoDeCierreUsado {
  moneda: string;
  /** El día del que se pidió el tipo. */
  fecha: string;
  /** El día de la publicación usada (anterior a `fecha` si no había una exacta). */
  fechaDelTipo: string;
  referencia: string;
}

export interface TiposDelMes {
  porMoneda: Map<string, TiposDeLaMoneda>;
  usados: TipoDeCierreUsado[];
}

/**
 * La partida necesita el tipo del cierre anterior si traía saldo, o si ya existía y un pago anulado la reabre aunque
 * estuviera saldada (el método B valúa lo reabierto a ese tipo).
 */
function necesitaTipoDeInicio(partida: PartidaEnMonedaExtranjera, desde: string): boolean {
  if (partida.saldoAlInicioCentavos !== 0) return true;
  return partida.fechaDeOrigen < desde && (partida.liquidaciones ?? []).some((l) => l.montoCentavos < 0);
}

/** Busca los tipos de inicio y de cierre de cada moneda que tiene partidas por revaluar. */
export class ReunidorDeTiposDelMes {
  constructor(private readonly tipos: TiposDelDia) {}

  async reunir(partidas: readonly PartidaEnMonedaExtranjera[], rango: RangoDeFechas): Promise<TiposDelMes> {
    const resultado: TiposDelMes = { porMoneda: new Map(), usados: [] };
    const revaluables = partidas.filter((partida) => partida.forma !== 'realizado');
    for (const moneda of new Set(revaluables.map((partida) => partida.moneda))) {
      const existentes = revaluables.some((p) => p.moneda === moneda && necesitaTipoDeInicio(p, rango.desde));
      const cierre = await this.exigir(moneda, rango.hasta);
      const inicio = existentes ? await this.exigir(moneda, diaAnterior(rango.desde)) : null;
      resultado.porMoneda.set(moneda, { inicio: inicio?.tipo ?? null, cierre: cierre.tipo });
      resultado.usados.push({
        moneda,
        fecha: rango.hasta,
        fechaDelTipo: cierre.fechaDelTipo,
        referencia: cierre.tipo.valor,
      });
    }
    return resultado;
  }

  private async exigir(moneda: string, fecha: string): Promise<TipoDelDia> {
    const tipo = await this.tipos.vigente(moneda, fecha);
    if (!tipo) throw new TipoDeCierreFaltante(moneda, fecha);
    return tipo;
  }
}
