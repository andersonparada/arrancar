import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  ingredientesSinExplicar,
  juntarPorLote,
  rendimientoSeAparta,
  revisarConsumos,
  type Consumo,
} from '../../../dominio/consumos.js';
import { costoEsperado } from '../../../dominio/costo-esperado.js';
import { aCantidad, deCentavos } from '../../../dominio/decimales.js';
import { FaltaExplicarLaDiferencia } from '../../../dominio/errores-de-orden.js';
import { revisarLoGastado, revisarTanda, salieron, type SalidaDeLaTanda } from '../../../dominio/orden.js';
import type { SolicitudDeOrden, VistaDeOrdenes } from '../../dto/orden.dto.js';
import type { PoliticaDeProduccion } from '../../puertos/politica-de-produccion.js';
import type { RenglonMedido } from '../../puertos/inventario-para-recetas.js';
import { calcularGastos, type Gastos } from './calcular-gastos.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import { MedidorDeConsumos, type ConsumosMedidos } from './medir-consumos.js';
import { prepararReceta, type RecetaDelLote } from './preparar-receta.js';
import { RepartidorDeLotes } from './repartir-en-lotes.js';

export interface LotePreparado extends RecetaDelLote {
  solicitud: SolicitudDeOrden;
  tanda: SalidaDeLaTanda;
  consumos: Consumo[];
  gastos: Gastos;
  costoEsperado: string;
  producto: RenglonMedido;
  codigoAutomatico: boolean;
}

export interface PedidoDeLote {
  operador: Operador;
  solicitud: SolicitudDeOrden;
  vista: VistaDeOrdenes;
}

const tandaDe = (solicitud: SolicitudDeOrden): SalidaDeLaTanda => ({
  preparada: aCantidad(solicitud.cantidadPreparada),
  producida: aCantidad(solicitud.cantidadProducida),
  danada: aCantidad(solicitud.cantidadDanada),
  causaDelDanado: solicitud.causaDelDanado,
});

function exigirExplicadas(
  solicitud: SolicitudDeOrden,
  { ingredientes, consumos }: ConsumosMedidos,
  porcentaje: number | null,
): void {
  const tanda = tandaDe(solicitud);
  if (salieron(tanda) === 0n) return;
  const sinExplicar = ingredientesSinExplicar(ingredientes, consumos, porcentaje);
  const rendimiento =
    !solicitud.diferenciaConfirmada && rendimientoSeAparta(salieron(tanda), tanda.preparada, porcentaje);
  if (sinExplicar.length || rendimiento) throw new FaltaExplicarLaDiferencia(sinExplicar, rendimiento);
}

/** Todo lo que se revisa y se calcula de un lote antes de mover una sola existencia. */
export class PreparadorDeLote {
  private readonly medidor: MedidorDeConsumos;
  private readonly repartidor: RepartidorDeLotes;

  constructor(private readonly dependencias: DependenciasDeOrdenes) {
    this.medidor = new MedidorDeConsumos(dependencias.inventario);
    this.repartidor = new RepartidorDeLotes(dependencias);
  }

  async preparar({ operador, solicitud, vista }: PedidoDeLote): Promise<LotePreparado> {
    const { inventario, politica } = this.dependencias;
    const receta = await prepararReceta(this.dependencias, solicitud);
    const articuloIds = [...solicitud.consumos.map((c) => c.articuloId), receta.receta.articuloId];
    await inventario.tomarCandados(operador, { articuloIds: [...new Set(articuloIds)] });
    await inventario.exigirMesAbierto(operador, solicitud.fecha);
    const politicaDeLaEmpresa = await politica.paraEmpresa(operador);
    const tanda = tandaDe(solicitud);
    revisarTanda(tanda);
    const medidos = await this.medidor.medir({ operador, solicitud, version: receta.version });
    const gastos = calcularGastos({
      ...{ solicitud, vista, version: receta.version, politica: politicaDeLaEmpresa },
      seSalvoAlgo: salieron(tanda) > 0n,
    });
    const consumos = await this.consumosRevisados(operador, solicitud, { medidos, politica: politicaDeLaEmpresa });
    revisarLoGastado(tanda, consumos);
    const esperado = this.esperado(medidos, gastos, solicitud.cantidadPreparada);
    const unidad = { articuloId: receta.receta.articuloId, cantidad: '1', unidadId: receta.version.unidadId };
    const [producto] = await inventario.medir(operador, [unidad], true);
    const { codigoAutomatico } = politicaDeLaEmpresa;
    const lote = { ...receta, solicitud, tanda, consumos, gastos, codigoAutomatico };
    return { ...lote, costoEsperado: esperado, producto: producto! };
  }

  private async consumosRevisados(
    operador: Operador,
    solicitud: SolicitudDeOrden,
    { medidos, politica }: { medidos: ConsumosMedidos; politica: PoliticaDeProduccion },
  ): Promise<Consumo[]> {
    revisarConsumos(medidos.consumos.filter((c) => c.usada + c.perdida > 0n));
    exigirExplicadas(solicitud, medidos, politica.diferenciaQuePideExplicacion);
    const { consumos, conLotes } = medidos;
    return juntarPorLote(await this.repartidor.repartir({ operador, solicitud, consumos, conLotes }));
  }

  private esperado({ esperados }: ConsumosMedidos, { propuesto }: Gastos, preparada: string): string {
    return costoEsperado({
      ingredientes: esperados.filter((esperado) => esperado.principal),
      manoDeObra: deCentavos(propuesto.manoDeObra),
      gastosIndirectos: deCentavos(propuesto.gastosIndirectos),
      rendimiento: preparada,
    }).total;
  }
}
