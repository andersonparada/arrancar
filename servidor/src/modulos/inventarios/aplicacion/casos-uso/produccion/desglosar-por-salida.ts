import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { planDeAjusteDeCostoDeOrigen } from '../../../dominio/ajuste-de-costo-de-origen.js';
import { aMovimientosDeCosto, type MovimientoDelKardex } from '../../../dominio/costeo/movimientos-del-kardex.js';
import { recalcularConCorrecciones } from '../../../dominio/costeo/correcciones-de-peso.js';
import type { PlanDeDocumento, RenglonDePlan } from '../../../dominio/plan-de-documento.js';
import { repartoAjustado } from '../../kardex/emisor-de-costos.js';
import { tramosDelMetodo } from '../../kardex/tramos-del-metodo.js';
import type { ArticuloParaMovimiento } from '../../puertos/catalogos-del-kardex.js';
import type { DependenciasDeProduccion } from './dependencias-de-produccion.js';
import { entradasDeOrigen, partesPorEntrada } from './entradas-de-origen.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

type Orden = OrdenesEntreModulos['inventarios.desglosar_por_salida'];
type Repartos = Orden['respuesta']['repartos'];

/** Un movimiento de valor que solo existe en memoria: el que dejaría el ajuste si se registrara. */
function movimientoSimulado(plan: PlanDeDocumento, renglon: RenglonDePlan, secuencia: number): MovimientoDelKardex {
  return {
    id: randomUUID(),
    documentoId: plan.documentoDeOrigenId!,
    articuloId: renglon.articuloId,
    bodegaId: null,
    loteId: null,
    fecha: plan.fecha,
    secuencia,
    tipo: 'valor',
    cantidad: 0n,
    costoTotal: 0n,
    costoUnitario: 0n,
    costoDelMetodo: false,
    saldoCantidad: 0n,
    saldoValor: 0n,
    montoAResultados: 0n,
    movimientoDeOrigenId: renglon.movimientoDeOrigenId!,
    parteDeReparto: renglon.reparto!.parte,
  };
}

/**
 * La orden `inventarios.desglosar_por_salida` (CU-CT-c): con el mismo motor del ajuste de costo dice qué parte de un monto
 * por entrada sigue en bodega y qué parte se fue en cada salida. Solo calcula: no guarda, no toca obras y no publica.
 */
export class DesglosarPorSalida {
  constructor(private readonly dependencias: DependenciasDeProduccion) {}

  /**
   * @throws EntradasDeOrigenInvalidas, DocumentoInvalido como el ajuste de costo de origen.
   */
  ejecutar(operador: Operador, orden: Orden['datos']): Promise<Orden['respuesta']> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => ({
      repartos: await this.repartos(orden),
    }));
  }

  private async repartos(orden: Orden['datos']): Promise<Repartos> {
    const { almacen, produccion, catalogos } = this.dependencias;
    const previas = await entradasDeOrigen(produccion, orden);
    await almacen.bloquear(previas.map((entrada) => entrada.articuloId));
    const entradas = await entradasDeOrigen(produccion, orden);
    const partes = partesPorEntrada(orden.partes);
    const plan = planDeAjusteDeCostoDeOrigen({
      ...orden,
      documentoDeOrigenId: randomUUID(),
      montoCentavos: [...partes.values()].reduce((suma, parte) => suma + parte, 0n),
      observaciones: null,
      entradas,
      partes,
    });
    const ids = [...new Set(plan.renglones.map((renglon) => renglon.articuloId))];
    const articulos = await catalogos.articulos(ids);
    const porArticulo = await unoPorUno(articulos, (articulo) => this.delArticulo(plan, articulo));
    return porArticulo.flat();
  }

  private async delArticulo(plan: PlanDeDocumento, articulo: ArticuloParaMovimiento): Promise<Repartos> {
    const { almacen, metodos } = this.dependencias;
    const guardados = await almacen.movimientosVigentes(articulo.id);
    const ultima = guardados.reduce((mayor, m) => Math.max(mayor, m.secuencia), 0);
    const simulados = plan.renglones
      .filter((renglon) => renglon.articuloId === articulo.id)
      .map((renglon, i) => movimientoSimulado(plan, renglon, ultima + 1 + i));
    const historia = await metodos.listar();
    const tramos = tramosDelMetodo(historia, historia.at(-1)?.metodo ?? 'promedio_ponderado');
    const { resultados } = recalcularConCorrecciones(aMovimientosDeCosto([...guardados, ...simulados]), tramos);
    const porId = new Map(resultados.map((r) => [r.id, r]));
    const desglosados = simulados.map((m) => {
      const resultado = porId.get(m.id)!;
      const movimiento = { ...m, costoTotal: resultado.costo, montoAResultados: resultado.aResultados };
      const porSalida = (resultado.porSalida ?? []).map((p) => ({ salidaId: p.salidaId, monto: Number(p.monto) }));
      return { movimiento, porSalida };
    });
    return this.conDestinos(desglosados, articulo);
  }

  private async conDestinos(
    desglosados: Array<{ movimiento: MovimientoDelKardex; porSalida: Array<{ salidaId: string; monto: number }> }>,
    articulo: ArticuloParaMovimiento,
  ): Promise<Repartos> {
    const ids = desglosados.flatMap((d) => [d.movimiento.movimientoDeOrigenId!, ...d.porSalida.map((p) => p.salidaId)]);
    const reales = await this.dependencias.almacen.destinosDeMovimientos(ids);
    const destinos = new Map(reales.map((d) => [d.movimientoId, d]));
    for (const { movimiento } of desglosados) {
      // El movimiento simulado no está en la base: su tipo es el del artículo.
      const origen = destinos.get(movimiento.movimientoDeOrigenId!)!;
      destinos.set(movimiento.id, { ...origen, tipoDeInventario: articulo.tipoDeInventario });
    }
    return desglosados.map(({ movimiento, porSalida }) => repartoAjustado(movimiento, porSalida, destinos));
  }
}
