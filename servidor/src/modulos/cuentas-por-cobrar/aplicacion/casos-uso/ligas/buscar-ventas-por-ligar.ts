import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import { agruparPor } from '../../../../core/compartido/dominio/agrupar.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  BusquedaDeVentasPorLigar,
  VentaPorLigar,
  VentasPorLigar,
} from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import { diaDeLaFactura, DIAS_PARA_UNA_SUMA_EXACTA, ventasDeLaFacturaDe } from '../../../dominio/dia-de-la-factura.js';
import { topeDeVentaMenorEn, type TopeDeVentaMenor } from '../../../dominio/factura-del-dia.js';
import { resumenDelDia } from '../../apoyo/ligas/resumen-del-dia.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { RepositorioDeLigas, VentaHallada } from '../../puertos/puertos-de-ligas.js';

/** Cuántas ventas se ofrecen como máximo para elegirlas a mano. */
export const MAXIMO_PARA_ELEGIR = 100;

const sinLaMarca = ({ delCliente: _, ...venta }: VentaHallada): VentaPorLigar => venta;

export interface PlazoParaLigar {
  /** Cuántos días atrás se pregunta por las ventas sin cliente; nulo, sin límite. */
  dias(operador: Operador): Promise<number | null>;
  /** Días antes de la factura en que se propone un día de ventas pequeñas aunque no sume igual. */
  diasDeLaFacturaDelDia(operador: Operador): Promise<number>;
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
   * Al preguntar, si el día de la factura no tiene ventas pequeñas de su establecimiento, va el anterior que toque
   * (`diaDeLaFactura`): se factura también a la mañana siguiente y, sin preguntar, el ingreso quedaría dos veces.
   */
  private async delDiaDeLaFactura(operador: Operador, busqueda: BusquedaDeVentasPorLigar) {
    const { diaDeLasVentas, totalCentavos, conLista } = busqueda;
    if (!diaDeLasVentas) return null;
    if (totalCentavos === null || conLista) return this.delDia(operador, busqueda);
    const filas = await this.filasDe(operador, [diaDeLasVentas]);
    const propias = ventasDeLaFacturaDe(filas, busqueda.localidadId ?? null);
    if (propias.length) return this.delDia(operador, busqueda);
    const anterior = await this.diaAnterior(operador, { ...busqueda, totalCentavos });
    return this.delDia(operador, { ...busqueda, diaDeLasVentas: anterior ?? diaDeLasVentas });
  }

  private async diaAnterior(operador: Operador, busqueda: BusquedaDeVentasPorLigar & { totalCentavos: number }) {
    const { fecha, totalCentavos, localidadId = null } = busqueda;
    const dias = Array.from({ length: DIAS_PARA_UNA_SUMA_EXACTA }, (_, i) => sumarDias(fecha, -(i + 1)));
    const porDia = agruparPor(await this.filasDe(operador, dias), (fila) => fila.dia);
    const plazo = await this.dependencias.plazo.diasDeLaFacturaDelDia(operador);
    return diaDeLaFactura(porDia, { fecha, totalCentavos, localidadId, dias: plazo });
  }

  /** Cada día con el límite de ley que regía; los días sin límite no tienen factura del día. */
  private async filasDe(operador: Operador, dias: readonly string[]) {
    const vigencias = await this.dependencias.limite.vigencias(operador);
    return this.dependencias.ligas.deVariosDias(
      dias.flatMap((dia) => {
        const limiteCentavos = topeDeVentaMenorEn(vigencias, dia);
        return limiteCentavos === null ? [] : [{ dia, limiteCentavos }];
      }),
    );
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
    const cajas = await this.dependencias.ligas.cajasDe(halladas.map(({ ventaId }) => ventaId));
    const ventas = halladas.flatMap((venta) => {
      const cajaId = cajas.get(venta.ventaId);
      return cajaId ? [{ ...sinLaMarca(venta), cajaId, sinCliente: !venta.delCliente }] : [];
    });
    return {
      ventas: ventas.slice(0, MAXIMO_PARA_ELEGIR),
      mas: Math.max(ventas.length - MAXIMO_PARA_ELEGIR, 0),
      enOtraCaja: halladas.length - ventas.length,
    };
  }
}
