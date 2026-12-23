import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type {
  DiferenciaDeRepartoEnEvento,
  DiferenciaDeSalidaEnEvento,
  PorSalida,
  RepartoAjustadoEnEvento,
} from '../../../core/contratos/inventarios.contratos.js';
import { destinoParaElEvento, type DestinoDeMovimiento } from '../../dominio/costeo/destino-de-movimiento.js';
import type { MovimientoDelKardex } from '../../dominio/costeo/movimientos-del-kardex.js';
import { CostoRecalculado } from '../../dominio/eventos.js';
import type { AlmacenDelKardex } from '../puertos/almacen-del-kardex.js';
import type { ActivosFijosDeInventarios } from '../puertos/activos-fijos-de-inventarios.js';
import type { PoliticaContableDeInventarios } from '../puertos/politica-contable-de-inventarios.js';
import { llevarCostoALasObras, type CostoDeReparto } from './costo-hacia-las-obras.js';
import type { CambiosDelRecalculo, DiferenciaDeRepartoGuardado } from './recalculador-de-articulo.js';

export interface DependenciasDelEmisor {
  almacen: AlmacenDelKardex;
  activosFijos: ActivosFijosDeInventarios;
  politicaContable: PoliticaContableDeInventarios;
}

export interface PedidoDeEventoDeRecalculo {
  causa: string;
  documentoId: string | null;
  /** La del documento que lo causa o, en un cambio de método, desde cuándo rige. */
  fecha: string;
  cambios: CambiosDelRecalculo;
}

type Destinos = ReadonlyMap<string, DestinoDeMovimiento>;

/** El desglose por salida de un reparto con el destino de cada una. */
const conDestino = (porSalida: readonly { salidaId: string; monto: number }[], destinos: Destinos): PorSalida[] =>
  porSalida.map(({ salidaId, monto }) => ({
    ...destinoParaElEvento(destinos.get(salidaId)!),
    montoCentavos: monto,
  }));

const paraLasObras = (
  reparto: { documentoId: string; fecha: string; porSalida: readonly { salidaId: string; monto: number }[] },
  destinos: Destinos,
): CostoDeReparto[] =>
  reparto.porSalida.map(({ salidaId, monto }) => ({
    documentoId: reparto.documentoId,
    fecha: reparto.fecha,
    destino: destinos.get(salidaId)!,
    montoCentavos: monto,
  }));

export function repartoAjustado(
  m: MovimientoDelKardex,
  porSalida: readonly { salidaId: string; monto: number }[],
  destinos: Destinos,
): Required<RepartoAjustadoEnEvento> {
  return {
    movimientoDeEntradaId: m.movimientoDeOrigenId!,
    absorbidoCentavos: Number(m.costoTotal),
    aResultadosCentavos: Number(m.montoAResultados),
    tipoDeInventario: destinos.get(m.id)!.tipoDeInventario,
    tipoDeLaEntrada: destinos.get(m.movimientoDeOrigenId!)!.tipoDeInventario,
    porSalida: conDestino(porSalida, destinos),
    sinSalidaCentavos: Number(m.montoAResultados) - porSalida.reduce((suma, p) => suma + p.monto, 0),
  };
}

/** Arma lo que los eventos de costo dicen de cada salida afectada y manda a las obras lo que les toca. */
export class EmisorDeCostos {
  constructor(private readonly dependencias: DependenciasDelEmisor) {}

  /** El evento de un recálculo, solo si algo ya registrado cambió. */
  async recalculo(operador: Operador, pedido: PedidoDeEventoDeRecalculo): Promise<EventoDominio | null> {
    const { causa, documentoId, fecha, cambios } = pedido;
    const { diferencias, repartos, recalculoId } = cambios;
    if (!recalculoId) return null;
    const destinos = await this.destinosDe(cambios);
    const costos = repartos.flatMap((reparto) => paraLasObras(reparto, destinos));
    return new CostoRecalculado({
      empresaId: operador.empresaId,
      causa,
      documentoId,
      fecha,
      recalculoId,
      diferencias: diferencias.map((d) => this.diferencia(d, destinos)),
      repartos: repartos.map((reparto) => this.reparto(reparto, destinos)),
      arrastres: cambios.arrastres,
      ajusteDeLoSalido: await this.dependencias.politicaContable.ajusteDeLoSalido(operador),
      obrasEnUso: await llevarCostoALasObras(this.dependencias.activosFijos, operador, costos),
    });
  }

  /**
   * Lo que un costo adicional o rebaja recién registrado dice de cada entrada: su tipo y a qué salidas fue, además de
   * la política y las obras que ya no lo admiten.
   */
  async ajuste(
    operador: Operador,
    datos: { documentoId: string; fecha: string; movimientos: readonly MovimientoDelKardex[] },
  ) {
    const { repartos, costos } = await this.repartosDelDocumento(datos);
    return {
      repartos,
      ajusteDeLoSalido: await this.dependencias.politicaContable.ajusteDeLoSalido(operador),
      obrasEnUso: await llevarCostoALasObras(this.dependencias.activosFijos, operador, costos),
    };
  }

  /** El desglose de un documento de reparto ya guardado (también para la respuesta de la orden de otro módulo). */
  async repartosDelDocumento(datos: {
    documentoId: string;
    fecha: string;
    movimientos: readonly MovimientoDelKardex[];
  }): Promise<{ repartos: Required<RepartoAjustadoEnEvento>[]; costos: CostoDeReparto[] }> {
    const { almacen } = this.dependencias;
    const filas = await almacen.repartosPorSalidaDelDocumento(datos.documentoId);
    const destinos = await this.destinos([
      ...filas.map((f) => f.movimientoDeSalidaId),
      ...datos.movimientos.flatMap((m) => [m.id, m.movimientoDeOrigenId!]),
    ]);
    const desglosados = datos.movimientos.map((m) => {
      const porSalida = filas
        .filter((f) => f.movimientoDeEntradaId === m.movimientoDeOrigenId)
        .map((f) => ({ salidaId: f.movimientoDeSalidaId, monto: Number(f.monto) }));
      return { movimiento: m, porSalida };
    });
    return {
      repartos: desglosados.map(({ movimiento, porSalida }) => repartoAjustado(movimiento, porSalida, destinos)),
      costos: desglosados.flatMap(({ porSalida }) => paraLasObras({ ...datos, porSalida }, destinos)),
    };
  }

  private async destinos(ids: readonly string[]): Promise<Destinos> {
    const destinos = await this.dependencias.almacen.destinosDeMovimientos(ids);
    return new Map(destinos.map((d) => [d.movimientoId, d]));
  }

  private destinosDe({ diferencias, repartos }: CambiosDelRecalculo): Promise<Destinos> {
    return this.destinos([
      ...diferencias.flatMap((d) => [d.movimientoId, ...(d.salidaDevueltaId ? [d.salidaDevueltaId] : [])]),
      ...repartos.flatMap((r) => [r.movimientoId, r.movimientoDeEntradaId, ...r.porSalida.map((p) => p.salidaId)]),
    ]);
  }

  private diferencia(d: CambiosDelRecalculo['diferencias'][number], destinos: Destinos): DiferenciaDeSalidaEnEvento {
    return {
      ...destinoParaElEvento(destinos.get(d.movimientoId)!),
      diferenciaCentavos: d.diferenciaCentavos,
      residuoCentavos: d.residuoCentavos,
      ...(d.salidaDevueltaId ? { tipoOriginal: destinos.get(d.salidaDevueltaId)!.tipoDeInventario } : {}),
    };
  }

  private reparto(r: DiferenciaDeRepartoGuardado, destinos: Destinos): DiferenciaDeRepartoEnEvento {
    return {
      documentoId: r.documentoId,
      movimientoDeEntradaId: r.movimientoDeEntradaId,
      diferenciaAbsorbidoCentavos: r.diferenciaAbsorbidoCentavos,
      diferenciaAResultadosCentavos: r.diferenciaAResultadosCentavos,
      fecha: r.fecha,
      tipoDeInventario: destinos.get(r.movimientoId)!.tipoDeInventario,
      tipoDeLaEntrada: destinos.get(r.movimientoDeEntradaId)!.tipoDeInventario,
      porSalida: conDestino(r.porSalida, destinos),
      sinSalidaCentavos: r.sinSalidaCentavos,
      moduloDeOrigen: destinos.get(r.movimientoId)!.moduloDeOrigen,
    };
  }
}
