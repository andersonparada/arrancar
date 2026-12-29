import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCantidad, deCentavos } from '../../../dominio/decimales.js';
import { LoteMalEscrito } from '../../../dominio/errores-de-orden.js';
import { salieron } from '../../../dominio/orden.js';
import type { ConsumoGuardado } from '../../puertos/repositorio-de-ordenes.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import type { LotePreparado } from './preparar-lote.js';

export interface Movimientos {
  operador: Operador;
  lote: LotePreparado;
  ordenId: string;
  numero: number;
  anio: number;
}

export interface Salida {
  documentoId: string | null;
  consumos: ConsumoGuardado[];
  /** En centavos. */
  costo: bigint;
}

export interface Entrada {
  documentoId: string;
  movimientoId: string;
  loteId: string | null;
  venceEl: string | null;
}

const sumarDias = (fecha: string, dias: number) =>
  new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

export class MovedorDeExistencias {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  /** Saca de la bodega lo usado y anota lo que costó cada renglón. */
  async sacar({ operador, lote, ordenId }: Movimientos): Promise<Salida> {
    const usados = lote.consumos.filter((consumo) => consumo.usada > 0n);
    const respuesta = usados.length
      ? await this.dependencias.inventario.sacar(operador, {
          origen: { modulo: 'produccion', documentoId: ordenId },
          bodegaId: lote.solicitud.bodegaDeInsumosId,
          fecha: lote.solicitud.fecha,
          renglones: usados.map(({ articuloId, loteId, usada }) => ({
            ...{ articuloId, loteId, cantidad: deCantidad(usada) },
          })),
        })
      : null;
    const costos = new Map(usados.map((consumo, i) => [consumo, respuesta!.porLinea[i]!]));
    const consumos = lote.consumos.map((consumo) => ({
      ...consumo,
      costo: deCentavos(BigInt(costos.get(consumo)?.costoCentavos ?? 0)),
      movimientoId: costos.get(consumo)?.movimientoId ?? null,
    }));
    return { documentoId: respuesta?.documentoId ?? null, consumos, costo: BigInt(respuesta?.costoCentavos ?? 0) };
  }

  /** Mete a la bodega lo que salió, buenos y dañados, al costo total del lote; nada si se perdió todo. */
  async meter(movimientos: Movimientos, costoTotal: bigint): Promise<Entrada | null> {
    const { operador, lote, ordenId } = movimientos;
    if (salieron(lote.tanda) === 0n) return null;
    const { solicitud, receta, version } = lote;
    const loteNuevo = this.loteNuevo(movimientos);
    const respuesta = await this.dependencias.inventario.meter(operador, {
      origen: { modulo: 'produccion', documentoId: ordenId },
      bodegaId: solicitud.bodegaDeProductoId,
      fecha: solicitud.fecha,
      renglones: [
        {
          articuloId: receta.articuloId,
          cantidad: deCantidad(salieron(lote.tanda)),
          unidadId: version.unidadId,
          costoCentavos: Number(costoTotal),
          lote: loteNuevo,
        },
      ],
    });
    const movimientoId = respuesta.porLinea[0]!.movimientoId;
    const loteId = await this.dependencias.consultas.loteDelMovimiento(movimientoId);
    const venceEl = loteNuevo?.fechaDeVencimiento ?? null;
    return { documentoId: respuesta.documentoId, movimientoId, loteId, venceEl };
  }

  private loteNuevo({ lote, numero, anio }: Movimientos) {
    const { solicitud, version, producto } = lote;
    if (!producto.manejaLotes) return null;
    const codigo = solicitud.codigoDeLote ?? (lote.codigoAutomatico ? `L-${anio}-${numero}` : null);
    if (!codigo) throw new LoteMalEscrito('Escriba el código del lote.');
    const porReceta = version.diasDeVida ? sumarDias(solicitud.fecha, version.diasDeVida) : null;
    const fechaDeVencimiento = producto.manejaVencimiento ? (solicitud.venceEl ?? porReceta) : null;
    return { codigo, fechaDeVencimiento, fechaDeFabricacion: solicitud.fecha };
  }
}
