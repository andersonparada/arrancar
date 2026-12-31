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

/** Cada línea pedida con lo que le falta y sus entradas, ya en la unidad base del artículo. */
export class ArmadorDeLineas {
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeLigas) {
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  async armar(datos: DatosDeLasLineas): Promise<LineaPorLigar[]> {
    const aplicadas = await this.dependencias.ligas.cantidadAplicada(datos.solicitadas.map((l) => l.lineaId));
    const armadas: LineaPorLigar[] = [];
    for (const solicitada of datos.solicitadas) {
      const linea = exigirDeLaMap(datos.lineas, solicitada.lineaId, 'La línea');
      const { facturada, pedidas } = await this.cantidades(solicitada, datos);
      armadas.push({
        lineaId: linea.lineaId,
        pendienteCentavos: pendienteDeLinea(linea),
        cantidadLibre: facturada - (aplicadas.get(linea.lineaId) ?? 0n),
        entradas: solicitada.entradas.map(({ movimientoId }, indice) => ({
          entradaId: exigirDeLaMap(datos.entradaDe, movimientoId, 'La entrada').entradaId,
          saldo: exigirDeLaMap(datos.saldos, movimientoId, 'La entrada'),
          pedida: pedidas[indice]!,
        })),
      });
    }
    return armadas;
  }

  /** Lo facturado y lo pedido de cada entrada; una línea cubre un solo producto. */
  private async cantidades(solicitada: LineaPorLigarSolicitada, { saldos }: DatosDeLasLineas) {
    const articulos = solicitada.entradas.map((e) => exigirDeLaMap(saldos, e.movimientoId, 'La entrada').articuloId);
    const [articuloId] = articulos;
    if (!articuloId || articulos.some((otro) => otro !== articuloId))
      throw new LineaQueNoSeLiga('Una línea de la factura se liga a las entradas de un solo producto.');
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
