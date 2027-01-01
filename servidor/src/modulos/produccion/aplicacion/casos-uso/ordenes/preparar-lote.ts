import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ingredientesSinExplicar, juntarPorLote, revisarConsumos, type Consumo } from '../../../dominio/consumos.js';
import { costoEsperado } from '../../../dominio/costo-esperado.js';
import { aCantidad, deCantidad, deCentavos } from '../../../dominio/decimales.js';
import { FaltaExplicarLaDiferencia } from '../../../dominio/errores-de-orden.js';
import { revisarLoGastado } from '../../../dominio/orden.js';
import { calcularGastos, type Gastos } from './calcular-gastos.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import { LoteDeUnProducto } from './lote-de-un-producto.js';
import { LoteDeVarios } from './lote-de-varios.js';
import type {
  FormaDelLote,
  LoMedido,
  LotePreparado,
  PedidoDeLote,
  ProductoMedido,
  ProductoPedido,
} from './lote-preparado.js';
import { MedidorDeConsumos, type ConsumosMedidos } from './medir-consumos.js';
import { prepararReceta, type RecetaDelLote } from './preparar-receta.js';
import { RepartidorDeLotes } from './repartir-en-lotes.js';

/** @throws FaltaExplicarLaDiferencia */
function exigirExplicadas(forma: FormaDelLote, lo: LoMedido): void {
  const { solicitud, medidos, productos, politica } = lo;
  const { rendimiento, aprovechamiento } = forma.seAparta(lo);
  if (!productos.length) return;
  const { ingredientes, consumos } = medidos;
  const sinExplicar = ingredientesSinExplicar(ingredientes, consumos, politica.diferenciaQuePideExplicacion);
  const delRendimiento = !solicitud.diferenciaConfirmada && rendimiento;
  if (sinExplicar.length || delRendimiento) {
    throw new FaltaExplicarLaDiferencia(sinExplicar, delRendimiento, aprovechamiento);
  }
}

function esperadoDe({ esperados }: ConsumosMedidos, { propuesto }: Gastos, preparada: string): string {
  return costoEsperado({
    ingredientes: esperados.filter((esperado) => esperado.principal),
    manoDeObra: deCentavos(propuesto.manoDeObra),
    gastosIndirectos: deCentavos(propuesto.gastosIndirectos),
    rendimiento: preparada,
  }).total;
}

/** Todo lo que se revisa y se calcula de un lote antes de mover una sola existencia. */
export class PreparadorDeLote {
  private readonly medidor: MedidorDeConsumos;
  private readonly repartidor: RepartidorDeLotes;

  constructor(private readonly dependencias: DependenciasDeOrdenes) {
    this.medidor = new MedidorDeConsumos(dependencias.inventario);
    this.repartidor = new RepartidorDeLotes(dependencias);
  }

  async preparar(pedido: PedidoDeLote): Promise<LotePreparado> {
    const { operador, solicitud } = pedido;
    const { inventario, politica } = this.dependencias;
    const receta = await prepararReceta(this.dependencias, solicitud);
    const forma = this.formaDe(receta, pedido);
    const pedidos = forma.pedidos();
    const articuloIds = [...solicitud.consumos.map((c) => c.articuloId), ...forma.articulos(pedidos)];
    await inventario.tomarCandados(operador, { articuloIds: [...new Set(articuloIds)] });
    await inventario.exigirMesAbierto(operador, solicitud.fecha);
    const completa = await forma.completar(operador);
    const lo: LoMedido = {
      solicitud: completa,
      politica: await politica.paraEmpresa(operador),
      medidos: await this.medidor.medir({ operador, solicitud: completa, version: receta.version }),
      productos: await this.medirProductos(operador, pedidos),
    };
    return this.revisar(pedido, { receta, forma, lo });
  }

  private formaDe(lote: RecetaDelLote, { solicitud }: PedidoDeLote): FormaDelLote {
    const { articuloId } = lote.receta;
    return articuloId === null
      ? new LoteDeVarios(this.dependencias, lote, solicitud)
      : new LoteDeUnProducto({ ...lote, articuloId }, solicitud);
  }

  private async medirProductos(operador: Operador, pedidos: ProductoPedido[]): Promise<ProductoMedido[]> {
    if (!pedidos.length) return [];
    const renglones = pedidos.map(({ articuloId, unidadId, buena, danada }) => ({
      ...{ articuloId, unidadId, cantidad: deCantidad(buena + danada) },
    }));
    const medidos = await this.dependencias.inventario.medir(operador, renglones, true);
    return pedidos.map((pedido, i) => {
      const { unidadBaseId, cantidadBase, masaEnLibras, manejaLotes, manejaVencimiento } = medidos[i]!;
      return {
        ...{ ...pedido, unidadId: pedido.unidadId ?? unidadBaseId, manejaLotes, manejaVencimiento },
        cantidadBase: aCantidad(cantidadBase),
        libras: masaEnLibras === null ? null : aCantidad(masaEnLibras),
      };
    });
  }

  private async revisar(
    { operador, vista }: PedidoDeLote,
    { receta, forma, lo }: { receta: RecetaDelLote; forma: FormaDelLote; lo: LoMedido },
  ): Promise<LotePreparado> {
    const { solicitud, medidos, politica } = lo;
    const gastos = calcularGastos({
      ...{ solicitud, vista, version: receta.version, politica },
      seSalvoAlgo: lo.productos.length > 0,
    });
    const consumos = await this.consumosRevisados(operador, forma, lo);
    revisarLoGastado(lo.productos.length > 0, consumos);
    return {
      ...{ ...receta, solicitud, consumos, gastos, codigoAutomatico: politica.codigoAutomatico },
      productos: await forma.valorar(operador, lo.productos),
      costoEsperado: esperadoDe(medidos, gastos, solicitud.cantidadPreparada),
    };
  }

  private async consumosRevisados(operador: Operador, forma: FormaDelLote, lo: LoMedido): Promise<Consumo[]> {
    const { solicitud, medidos } = lo;
    revisarConsumos(medidos.consumos.filter((c) => c.usada + c.perdida > 0n));
    exigirExplicadas(forma, lo);
    const { consumos, conLotes } = medidos;
    return juntarPorLote(await this.repartidor.repartir({ operador, solicitud, consumos, conLotes }));
  }
}
