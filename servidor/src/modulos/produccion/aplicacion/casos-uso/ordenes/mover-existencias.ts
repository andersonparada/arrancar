import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCantidad, deCentavos } from '../../../dominio/decimales.js';
import { LoteMalEscrito } from '../../../dominio/errores-de-orden.js';
import { sumarDias } from '../../../dominio/fechas.js';
import type { ConsumoGuardado } from '../../puertos/repositorio-de-ordenes.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import type { LotePreparado, ProductoDelLote } from './lote-preparado.js';

/** Sin reinicio anual el año es 0: el número solo ya no se repite. */
const codigoDe = (anio: number, numero: number): string => (anio ? `L-${anio}-${numero}` : `L-${numero}`);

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
  /** El tipo de inventario de cada movimiento de la salida. */
  tipos: ReadonlyMap<string, string>;
  /** En centavos. */
  costo: bigint;
}

/** La línea de la entrada de cada producto, en el orden en que salieron. */
export interface LineaDeEntrada {
  movimientoId: string;
  tipoDeInventario: string;
  loteId: string | null;
  venceEl: string | null;
  /** En centavos. */
  costo: bigint;
}

export interface Entrada {
  documentoId: string;
  lineas: LineaDeEntrada[];
}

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
    const { documentoId = null, costoCentavos = 0, porLinea = [] } = respuesta ?? {};
    const tipos = new Map(porLinea.map((linea) => [linea.movimientoId, linea.tipoDeInventario ?? '']));
    return { documentoId, consumos, tipos, costo: BigInt(costoCentavos) };
  }

  /** Mete a la bodega lo que salió, buenos y dañados, cada producto con su costo; nada si se perdió todo. */
  async meter(movimientos: Movimientos, costos: readonly bigint[]): Promise<Entrada | null> {
    const { operador, lote, ordenId } = movimientos;
    if (!lote.productos.length) return null;
    const { solicitud } = lote;
    const lotes = lote.productos.map((producto) => this.loteNuevo(movimientos, producto));
    const respuesta = await this.dependencias.inventario.meter(operador, {
      origen: { modulo: 'produccion', documentoId: ordenId },
      bodegaId: solicitud.bodegaDeProductoId,
      fecha: solicitud.fecha,
      renglones: lote.productos.map(({ articuloId, unidadId, buena, danada }, i) => ({
        ...{ articuloId, unidadId, cantidad: deCantidad(buena + danada) },
        ...{ costoCentavos: Number(costos[i]!), lote: lotes[i]! },
      })),
    });
    const lineas: LineaDeEntrada[] = [];
    for (const [i, { movimientoId, tipoDeInventario = '' }] of respuesta.porLinea.entries()) {
      const loteId = await this.dependencias.consultas.loteDelMovimiento(movimientoId);
      const venceEl = lotes[i]?.fechaDeVencimiento ?? null;
      lineas.push({ movimientoId, tipoDeInventario, loteId, venceEl, costo: costos[i]! });
    }
    return { documentoId: respuesta.documentoId, lineas };
  }

  private loteNuevo({ lote, numero, anio }: Movimientos, producto: ProductoDelLote) {
    if (!producto.manejaLotes) return null;
    const { solicitud } = lote;
    const codigo = solicitud.codigoDeLote ?? (lote.codigoAutomatico ? codigoDe(anio, numero) : null);
    if (!codigo) throw new LoteMalEscrito('Escriba el código del lote.');
    const porReceta = producto.diasDeVida ? sumarDias(solicitud.fecha, producto.diasDeVida) : null;
    const fechaDeVencimiento = producto.manejaVencimiento ? (producto.venceEl ?? porReceta) : null;
    return { codigo, fechaDeVencimiento, fechaDeFabricacion: solicitud.fecha };
  }
}
