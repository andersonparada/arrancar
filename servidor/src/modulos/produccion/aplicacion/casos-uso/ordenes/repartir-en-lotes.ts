import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Consumo } from '../../../dominio/consumos.js';
import { aCantidad, deCantidad } from '../../../dominio/decimales.js';
import { FaltaExistenciaEnLosLotes } from '../../../dominio/errores-de-orden.js';
import type { SolicitudDeOrden } from '../../dto/orden.dto.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';

interface Toma {
  loteId: string | null;
  cantidad: bigint;
}

type Tomas = Map<string, Toma[]>;

export interface Reparto {
  operador: Operador;
  solicitud: SolicitudDeOrden;
  consumos: Consumo[];
  conLotes: Set<string>;
}

const total = ({ usada, perdida }: Consumo) => usada + perdida;

/** Pone lote a lo que no lo trae: el que vence antes, primero para lo usado y después para lo perdido. */
export class RepartidorDeLotes {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  async repartir(reparto: Reparto): Promise<Consumo[]> {
    const sinLote = (c: Consumo) => !c.loteId && reparto.conLotes.has(c.articuloId) && total(c) > 0n;
    const pendientes = reparto.consumos.filter(sinLote);
    if (pendientes.length === 0) return reparto.consumos;
    const tomas = await this.proponer(reparto, pendientes);
    const esperadaPuesta = new Set<Consumo>();
    const piezas = (['usada', 'perdida'] as const).flatMap((campo) =>
      pendientes.flatMap((consumo) =>
        tomarDe(tomas.get(consumo.articuloId)!, consumo[campo]).map((toma): Consumo => {
          const esperada = esperadaPuesta.has(consumo) ? 0n : consumo.esperada;
          esperadaPuesta.add(consumo);
          const perdida = campo === 'perdida' ? toma.cantidad : 0n;
          const usada = campo === 'usada' ? toma.cantidad : 0n;
          const causa = perdida > 0n ? consumo.causa : null;
          return { ...consumo, ...{ loteId: toma.loteId, esperada, usada, perdida, causa } };
        }),
      ),
    );
    return [...reparto.consumos.filter((c) => !sinLote(c)), ...piezas];
  }

  private async proponer({ operador, solicitud, consumos }: Reparto, pendientes: Consumo[]): Promise<Tomas> {
    const porArticulo = new Map<string, bigint>();
    for (const c of pendientes) porArticulo.set(c.articuloId, (porArticulo.get(c.articuloId) ?? 0n) + total(c));
    const propuesta = await this.dependencias.inventario.proponerLotes(operador, {
      bodegaId: solicitud.bodegaDeInsumosId,
      fecha: solicitud.fecha,
      renglones: [...porArticulo].map(([articuloId, cantidad]) => ({ articuloId, cantidad: deCantidad(cantidad) })),
      yaTomado: consumos
        .filter((c) => c.loteId)
        .map((c) => ({ articuloId: c.articuloId, loteId: c.loteId, cantidad: deCantidad(total(c)) })),
    });
    const faltante = propuesta.find((renglon) => aCantidad(renglon.faltante) > 0n);
    if (faltante) await this.avisarFaltante(faltante.articuloId);
    return new Map(
      propuesta.map((renglon) => [
        renglon.articuloId,
        renglon.lotes.map(({ loteId, cantidad }) => ({ loteId, cantidad: aCantidad(cantidad) })),
      ]),
    );
  }

  private async avisarFaltante(articuloId: string): Promise<never> {
    const nombres = await this.dependencias.consultas.nombresDeArticulos([articuloId]);
    throw new FaltaExistenciaEnLosLotes(nombres.get(articuloId) ?? 'un ingrediente');
  }
}

/** Saca `cantidad` de las tomas en su orden, gastándolas. */
function tomarDe(tomas: Toma[], cantidad: bigint): Toma[] {
  const sacadas: Toma[] = [];
  let falta = cantidad;
  for (const toma of tomas) {
    const parte = toma.cantidad < falta ? toma.cantidad : falta;
    if (parte === 0n) continue;
    sacadas.push({ loteId: toma.loteId, cantidad: parte });
    toma.cantidad -= parte;
    falta -= parte;
  }
  return sacadas;
}
