import { CAUSA_DE_MERMA, esSobrante, type LineaDeAjusteEscrita } from '../../../dominio/ajuste.js';
import { costoDeLaCorreccion, type SalidaCorregible } from '../../../dominio/correccion-de-salida.js';
import { costoDelSobrante } from '../../../dominio/costo-del-sobrante.js';
import type { MovimientoDelKardex } from '../../../dominio/costeo/movimientos-del-kardex.js';
import type { MetodoDeCosteo } from '../../../dominio/costeo/tipos.js';
import { ErrorDeRegistroSinSalida } from '../../../dominio/errores-de-ajuste.js';
import type { RenglonDePlan } from '../../../dominio/plan-de-documento.js';
import { reglaDeIva } from '../../../dominio/regla-de-iva.js';
import type { LineaDeAjusteGuardada } from '../../puertos/repositorio-de-ajustes.js';
import type { DependenciasDeAjustes } from './dependencias-de-ajustes.js';

/** Una línea del ajuste lista para el kardex: su renglón, si exige factura y, si corrige una salida, cuál. */
export interface RenglonArmado {
  linea: LineaDeAjusteGuardada;
  renglon: RenglonDePlan;
  requiereFactura: boolean;
  ivaPorConfirmar?: boolean;
  salidaCorregida: SalidaCorregible | null;
}

export interface PedidoDeArmado {
  fecha: string;
  lineas: readonly LineaDeAjusteGuardada[];
  metodo: MetodoDeCosteo;
  /** El régimen de IVA de la empresa a la fecha del ajuste (nulo si no tiene datos fiscales). */
  regimenDeIva: string | null;
  /** Si el artículo se echa a perder: decide el IVA de su merma normal. */
  perecedero: (articuloId: string) => boolean;
}

type BaseDeRenglon = Pick<RenglonDePlan, 'articuloId' | 'loteId' | 'cantidad' | 'cantidadEscrita' | 'unidadEscritaId'>;

interface Contexto {
  pedido: PedidoDeArmado;
  movimientos: readonly MovimientoDelKardex[];
}

const magnitud = (cantidad: bigint): bigint => (cantidad < 0n ? -cantidad : cantidad);

/** La línea guardada como la revisó el dominio al escribirse (para revalidar las correcciones al aprobar). */
export const comoEscrita = (linea: LineaDeAjusteGuardada): LineaDeAjusteEscrita => ({
  articuloId: linea.articuloId,
  loteId: linea.loteId,
  cantidad: linea.cantidad,
  causa: linea.causa,
  movimientoDeOrigenId: linea.movimientoDeOrigenId,
  soporteNumero: linea.soporteNumero,
  costoManual: linea.costoTotal,
  observacion: linea.observacion,
});

const baseDe = (linea: LineaDeAjusteGuardada): BaseDeRenglon => ({
  articuloId: linea.articuloId,
  loteId: linea.loteId,
  cantidad: magnitud(linea.cantidad),
  cantidadEscrita: null,
  unidadEscritaId: null,
});

/**
 * Arma los renglones del documento de un ajuste que se aprueba (§6.9): el faltante sale al costo del método (cero
 * provisional, lo calcula el motor), el sobrante entra al costo de V-5 y el error de registro, al costo de la salida
 * que corrige. De paso decide si cada faltante exige factura (§6.8).
 */
export class ArmadorDeRenglonesDeAjuste {
  constructor(private readonly dependencias: DependenciasDeAjustes) {}

  async armar(pedido: PedidoDeArmado): Promise<RenglonArmado[]> {
    const armados: RenglonArmado[] = [];
    const kardex = new Map<string, readonly MovimientoDelKardex[]>();
    for (const linea of pedido.lineas) {
      if (!kardex.has(linea.articuloId)) {
        kardex.set(linea.articuloId, await this.dependencias.almacen.movimientosVigentes(linea.articuloId));
      }
      armados.push(await this.armarUna(linea, { pedido, movimientos: kardex.get(linea.articuloId)! }));
    }
    return armados;
  }

  private async armarUna(linea: LineaDeAjusteGuardada, contexto: Contexto): Promise<RenglonArmado> {
    if (!esSobrante(linea)) return this.deUnFaltante(linea, contexto.pedido);
    if (linea.causa === 'error_de_registro') return this.deUnaCorreccion(linea);
    const costoTotal = await this.costoDeUnSobrante(linea, contexto);
    const renglon: RenglonDePlan = { ...baseDe(linea), costoTotal, sentido: 'entrada' };
    return { linea, renglon, requiereFactura: false, salidaCorregida: null };
  }

  private deUnFaltante(linea: LineaDeAjusteGuardada, { regimenDeIva, perecedero }: PedidoDeArmado): RenglonArmado {
    const conSoporte = Boolean(linea.soporteNumero && linea.soporteArchivoId);
    const iva = reglaDeIva(
      regimenDeIva,
      linea.causa === CAUSA_DE_MERMA
        ? { tipo: 'merma_normal', perecedero: perecedero(linea.articuloId), conSoporte }
        : { tipo: 'faltante', causa: linea.causa, conSoporte },
    );
    const renglon: RenglonDePlan = { ...baseDe(linea), costoTotal: 0n, sentido: 'salida' };
    const { requiereFactura, porConfirmar: ivaPorConfirmar } = iva;
    return { linea, renglon, requiereFactura, ivaPorConfirmar, salidaCorregida: null };
  }

  private async deUnaCorreccion(linea: LineaDeAjusteGuardada): Promise<RenglonArmado> {
    const salida = await this.dependencias.correcciones.salida(linea.movimientoDeOrigenId!);
    if (!salida) throw new ErrorDeRegistroSinSalida();
    const base = baseDe(linea);
    const costoTotal = costoDeLaCorreccion(salida, base.cantidad);
    const renglon: RenglonDePlan = {
      ...base,
      costoTotal,
      sentido: 'entrada',
      movimientoDeOrigenId: salida.movimientoId,
    };
    return { linea, renglon, requiereFactura: false, salidaCorregida: salida };
  }

  private async costoDeUnSobrante(linea: LineaDeAjusteGuardada, { pedido, movimientos }: Contexto): Promise<bigint> {
    return costoDelSobrante({
      metodo: pedido.metodo,
      fecha: pedido.fecha,
      cantidad: linea.cantidad,
      movimientos,
      entradas: await this.dependencias.correcciones.entradasDelArticulo(linea.articuloId),
      costoManual: linea.costoTotal,
    });
  }
}
