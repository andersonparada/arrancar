import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  BusquedaDeVentasPorLigar,
  VentaPorLigar,
  VentasPorLigar,
} from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { RepositorioDeLigas, VentaHallada } from '../../puertos/puertos-de-ligas.js';

/** Cuántas ventas se ofrecen como máximo para elegirlas a mano. */
export const MAXIMO_PARA_ELEGIR = 100;

const sinLaMarca = ({ delCliente: _, ...venta }: VentaHallada): VentaPorLigar => venta;

export interface PlazoParaLigar {
  /** Cuántos días atrás se pregunta por las ventas sin cliente; nulo, sin límite. */
  dias(operador: Operador): Promise<number | null>;
}

interface Dependencias {
  guardia: GuardiaDeFunciones;
  ligas: RepositorioDeLigas;
  plazo: PlazoParaLigar;
}

/**
 * Las ventas anotadas sin factura que pueden ser las de una factura. Con total, es la pregunta automática: van las de
 * todas las cajas con lo mínimo. Sin total, son para elegirlas: solo las que el usuario ve, hasta el máximo (primero
 * las del cliente), cuántas más hay y cuántas en otra caja.
 */
export class BuscarVentasPorLigar extends CasoDeUsoConFuncion<BusquedaDeVentasPorLigar, VentasPorLigar> {
  readonly requisito = exento('Solo lee ventas ya anotadas');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, busqueda: BusquedaDeVentasPorLigar): Promise<VentasPorLigar> {
    const { ligas, plazo } = this.dependencias;
    const { clienteId, totalCentavos, fecha, conLoDelDia } = busqueda;
    // Al elegirlas a mano no hay plazo: allí se buscan las más viejas.
    const dias = totalCentavos === null ? null : await plazo.dias(operador);
    const halladas = await ligas.porLigar({ clienteId, totalCentavos, fecha, dias });
    const delDia = conLoDelDia ? await ligas.delDia(fecha) : null;
    const delCliente = halladas.filter((venta) => venta.delCliente && venta.motivo === null).length;
    if (totalCentavos !== null) return { ventas: halladas.map(sinLaMarca), enOtraCaja: 0, delCliente, delDia };
    return { ...(await this.paraElegir(halladas)), delCliente, delDia };
  }

  private async paraElegir(halladas: VentaHallada[]) {
    const visibles = await this.dependencias.ligas.visibles(halladas.map(({ ventaId }) => ventaId));
    const ventas = halladas.filter(({ ventaId }) => visibles.has(ventaId)).map(sinLaMarca);
    return {
      ventas: ventas.slice(0, MAXIMO_PARA_ELEGIR),
      mas: Math.max(ventas.length - MAXIMO_PARA_ELEGIR, 0),
      enOtraCaja: halladas.length - ventas.length,
    };
  }
}
