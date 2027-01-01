import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  BusquedaDeVentasPorLigar,
  VentaPorLigar,
  VentasPorLigar,
} from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import { topeDeVentaMenorEn, type TopeDeVentaMenor } from '../../../dominio/factura-del-dia.js';
import { resumenDelDia } from '../../apoyo/ligas/resumen-del-dia.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { RepositorioDeLigas, VentaHallada } from '../../puertos/puertos-de-ligas.js';

/** Cuántas ventas se ofrecen como máximo para elegirlas a mano. */
export const MAXIMO_PARA_ELEGIR = 100;

/** Sin plazo configurado, hasta dónde atrás se busca el día de las ventas pequeñas. */
const DIAS_ATRAS_SIN_PLAZO = 366;

const sinLaMarca = ({ delCliente: _, ...venta }: VentaHallada): VentaPorLigar => venta;

export interface PlazoParaLigar {
  /** Cuántos días atrás se pregunta por las ventas sin cliente; nulo, sin límite. */
  dias(operador: Operador): Promise<number | null>;
}

export interface LimiteDeLaVentaMenor {
  vigencias(operador: Operador): Promise<TopeDeVentaMenor>;
}

interface Dependencias {
  limite: LimiteDeLaVentaMenor;
  guardia: GuardiaDeFunciones;
  ligas: RepositorioDeLigas;
  plazo: PlazoParaLigar;
}

/**
 * Las ventas anotadas sin factura que pueden ser las de una factura. Con total, es la pregunta automática: van las de
 * todas las cajas con lo mínimo. Sin total, son para elegirlas: solo las que el usuario ve, hasta el máximo (primero
 * las del cliente), cuántas más hay (de las de mostrador, al menos una) y cuántas del cliente en otra caja.
 */
export class BuscarVentasPorLigar extends CasoDeUsoConFuncion<BusquedaDeVentasPorLigar, VentasPorLigar> {
  readonly requisito = exento('Solo lee ventas ya anotadas');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, busqueda: BusquedaDeVentasPorLigar): Promise<VentasPorLigar> {
    const { ligas, plazo } = this.dependencias;
    const { clienteId, totalCentavos, fecha } = busqueda;
    // Al elegirlas a mano no hay plazo: allí se buscan las más viejas.
    const dias = totalCentavos === null ? null : await plazo.dias(operador);
    const maximo = MAXIMO_PARA_ELEGIR + 1;
    const halladas = await ligas.porLigar({ clienteId, totalCentavos, fecha, dias, maximo });
    const delDia = await this.delDiaDeLaFactura(operador, busqueda);
    const delCliente = halladas.filter((venta) => venta.delCliente && venta.motivo === null).length;
    if (totalCentavos !== null) return { ventas: await this.conLoMinimo(halladas), enOtraCaja: 0, delCliente, delDia };
    return { ...(await this.paraElegir(halladas)), delCliente, delDia };
  }

  /** De una caja que el usuario no ve solo salen número, fecha y total, y si se puede ligar. */
  private async conLoMinimo(halladas: VentaHallada[]): Promise<VentaPorLigar[]> {
    const visibles = await this.dependencias.ligas.visibles(halladas.map(({ ventaId }) => ventaId));
    return halladas.map(sinLaMarca).map((venta) => {
      if (visibles.has(venta.ventaId)) return venta;
      return { ...venta, condicion: null, motivo: venta.motivo === null ? null : ('otra_caja' as const) };
    });
  }

  /**
   * Al preguntar, si el día de la factura no tiene qué ofrecer, va el último anterior que sí: se factura también a la
   * mañana siguiente y, sin preguntar, el ingreso quedaría dos veces.
   */
  private async delDiaDeLaFactura(operador: Operador, busqueda: BusquedaDeVentasPorLigar) {
    const delDia = await this.delDia(operador, busqueda);
    const seBuscaAntes = busqueda.totalCentavos !== null && !busqueda.conLista && !delDia?.cuantas;
    if (!busqueda.diaDeLasVentas || !seBuscaAntes) return delDia;
    return (await this.delUltimoDiaConVentas(operador, busqueda, busqueda.diaDeLasVentas)) ?? delDia;
  }

  private async delUltimoDiaConVentas(operador: Operador, busqueda: BusquedaDeVentasPorLigar, antesDe: string) {
    const { ligas, limite, plazo } = this.dependencias;
    const limiteCentavos = topeDeVentaMenorEn(await limite.vigencias(operador), antesDe);
    if (limiteCentavos === null) return null;
    const dias = (await plazo.dias(operador)) ?? DIAS_ATRAS_SIN_PLAZO;
    // El establecimiento de la factura se mira día por día.
    for (const dia of await ligas.diasPorFacturar({ antesDe, dias, limiteCentavos })) {
      const delDia = await this.delDia(operador, { ...busqueda, diaDeLasVentas: dia });
      if (delDia?.cuantas) return delDia;
    }
    return null;
  }

  private async delDia(operador: Operador, busqueda: BusquedaDeVentasPorLigar): Promise<VentasPorLigar['delDia']> {
    const { diaDeLasVentas: dia, totalCentavos, localidadId = null, conLista = false } = busqueda;
    if (!dia) return null;
    const limite = topeDeVentaMenorEn(await this.dependencias.limite.vigencias(operador), dia);
    if (limite === null) return null;
    const filas = await this.dependencias.ligas.delDia(dia, limite);
    return resumenDelDia(filas, { dia, totalCentavos, localidadId, conLista, limiteCentavos: limite });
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
