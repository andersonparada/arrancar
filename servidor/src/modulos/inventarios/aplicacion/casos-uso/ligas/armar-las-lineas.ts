import { proporcion } from '../../../dominio/costeo/escalas.js';
import { aCentavosEnteros } from '../../../dominio/decimales.js';
import type { SaldoDeEntrada } from '../../../dominio/devolucion-por-facturar.js';
import { LineaQueNoSeLiga } from '../../../dominio/errores-de-ligas.js';
import { pendienteDeLinea, type LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import type { LineaPorLigar } from '../../../dominio/liga-de-factura.js';
import type { LineaPorLigarSolicitada } from '../../dto/liga.dto.js';
import { ResolutorDeRenglones } from '../../kardex/resolutor-de-renglones.js';
import { exigirDeLaMap } from './apoyo.js';
import type { DependenciasDeLigas } from './dependencias.js';

export interface DatosDeLasLineas {
  solicitadas: readonly LineaPorLigarSolicitada[];
  lineas: ReadonlyMap<string, LineaDeCompra>;
  saldos: ReadonlyMap<string, SaldoDeEntrada>;
  entradaDe: ReadonlyMap<string, { entradaId: string }>;
}

/** Una línea de la factura cubre un solo producto, aunque se ligue por partes. */
function exigirUnProductoPorLinea({ solicitadas, saldos }: DatosDeLasLineas): void {
  const productos = new Map<string, string>();
  for (const { lineaId, entradas } of solicitadas)
    for (const { movimientoId } of entradas) {
      const { articuloId } = exigirDeLaMap(saldos, movimientoId, 'La entrada');
      if ((productos.get(lineaId) ?? articuloId) !== articuloId)
        throw new LineaQueNoSeLiga('Una línea de la factura se liga a las entradas de un solo producto.');
      productos.set(lineaId, articuloId);
    }
}

interface DeLaLinea {
  facturada: bigint;
  yaAplicada: bigint;
  /** Centavos de cada línea que aún no toma ninguna parte; se va descontando. */
  sinRepartir: Map<string, bigint>;
}

/**
 * Toda la línea cuando la liga una persona aquí. Cuando otro módulo liga una parte, solo el costo y la cantidad de esa
 * parte: lo aplicado por otras partes ya no cuenta contra su cantidad. Si a la línea le falta menos que la parte (algo
 * se recibió directo de la factura), la cantidad se recorta en la misma proporción y el costo por unidad no cambia.
 */
function loQueSeReparte(
  { lineaId, costoDeLaParte }: LineaPorLigarSolicitada,
  { facturada, yaAplicada, sinRepartir }: DeLaLinea,
): Pick<LineaPorLigar, 'pendienteCentavos' | 'cantidadLibre'> {
  const pendiente = sinRepartir.get(lineaId)!;
  if (costoDeLaParte === undefined) return { pendienteCentavos: pendiente, cantidadLibre: facturada - yaAplicada };
  const parte = aCentavosEnteros(costoDeLaParte);
  const pendienteCentavos = parte < pendiente ? parte : pendiente;
  sinRepartir.set(lineaId, pendiente - pendienteCentavos);
  const cantidadLibre = parte > pendiente ? proporcion(facturada, pendiente, parte) : facturada;
  return { pendienteCentavos, cantidadLibre };
}

/** Cada línea pedida con lo que le falta y sus entradas, ya en la unidad base del artículo. */
export class ArmadorDeLineas {
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeLigas) {
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  async armar(datos: DatosDeLasLineas): Promise<LineaPorLigar[]> {
    exigirUnProductoPorLinea(datos);
    const aplicadas = await this.dependencias.ligas.cantidadAplicada(datos.solicitadas.map((l) => l.lineaId));
    const sinRepartir = new Map([...datos.lineas].map(([id, linea]) => [id, pendienteDeLinea(linea)]));
    const armadas: LineaPorLigar[] = [];
    for (const solicitada of datos.solicitadas) {
      const { lineaId } = exigirDeLaMap(datos.lineas, solicitada.lineaId, 'La línea');
      const { facturada, pedidas } = await this.cantidades(solicitada, datos);
      const yaAplicada = aplicadas.get(lineaId) ?? 0n;
      armadas.push({
        lineaId,
        ...loQueSeReparte(solicitada, { facturada, yaAplicada, sinRepartir }),
        entradas: solicitada.entradas.map(({ movimientoId }, indice) => ({
          entradaId: exigirDeLaMap(datos.entradaDe, movimientoId, 'La entrada').entradaId,
          saldo: exigirDeLaMap(datos.saldos, movimientoId, 'La entrada'),
          pedida: pedidas[indice]!,
        })),
      });
    }
    return armadas;
  }

  /** Lo facturado y lo pedido de cada entrada. */
  private async cantidades(solicitada: LineaPorLigarSolicitada, { saldos }: DatosDeLasLineas) {
    const articuloId = exigirDeLaMap(saldos, solicitada.entradas[0]?.movimientoId ?? '', 'La entrada').articuloId;
    const { unidadId, cantidadFacturada, entradas } = solicitada;
    const escritas = [cantidadFacturada, ...entradas.map((e) => e.cantidad ?? '0')];
    const enBase = await this.resolutor.enUnidadBase(
      escritas.map((cantidad) => ({ articuloId, cantidad, unidadId })),
      true,
    );
    return {
      facturada: enBase[0]!.cantidad,
      pedidas: entradas.map((e, indice) => (e.cantidad === null ? null : enBase[indice + 1]!.cantidad)),
    };
  }
}
