import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDelReporteDeDirectos } from '../../apoyo/cobros/dependencias-de-cobros.js';
import {
  armarReporteDeDirectos,
  type ReporteDeCobrosDirectosDto,
} from '../../apoyo/cobros/armar-reporte-de-directos.js';
import {
  depositoPorRevisarDto,
  leerElDineroGuardado,
  type DepositoPorRevisarDto,
  type DineroGuardadoDto,
} from '../../apoyo/cobros/armar-dinero-guardado.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import { RECURSO_DE_CAJAS } from '../../ve-todas-las-cajas.js';

export type { ReporteDeCobrosDirectosDto };

type Rango = { desde: string; hasta: string };

export interface ReporteDeDirectosConDineroDto extends ReporteDeCobrosDirectosDto {
  dineroGuardado: DineroGuardadoDto;
  depositosPorRevisar: DepositoPorRevisarDto[];
}

/** El día anterior a una fecha ISO. */
function diaAnterior(fecha: string): string {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() - 1);
  return dia.toISOString().slice(0, 10);
}

/** El reporte «Cobrado sin caja ni banco» (§24.8-E, condición 5): no se puede apagar. */
export class ReporteDeCobrosDirectos extends CasoDeUsoConFuncion<Rango, ReporteDeDirectosConDineroDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDelReporteDeDirectos) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, rango: Rango): Promise<ReporteDeDirectosConDineroDto> {
    const { efectivo } = this.dependencias;
    const { cobros } = this.dependencias;
    const filas = await cobros.directosDelRango(rango);
    const devoluciones = await efectivo.devolucionesDelRango(rango);
    const conRecibo = devoluciones.flatMap(({ cobroId }) => (cobroId ? [cobroId] : []));
    const origenes = await cobros.origenDeVentaDe([...filas.map(({ cobro }) => cobro.id), ...conRecibo]);
    const topeCentavos = await this.dependencias.configuracion.topeDelDirectoCentavos(operador);
    const ultimoCambioDelTope = await this.dependencias.rastroDelTope.ultimoCambio();
    const tope = { topeCentavos, ultimoCambioDelTope };
    const datos = { filas, devoluciones, origenes, ...tope, ...(await this.saldosYMovimientos(rango)) };
    const reporte = armarReporteDeDirectos(rango, { ...datos, ...(await this.contadoDe(operador, rango)) });
    return {
      ...reporte,
      // «Valores por depositar» suma recibos y ventas sin caja: sale del saldo único, no del cuadre de recibos.
      ...(await leerElDineroGuardado(this.dependencias.dinero, rango)),
      depositosPorRevisar: (await efectivo.depositosPorRevisar(rango)).map(depositoPorRevisarDto),
    };
  }

  private async saldosYMovimientos(rango: Rango) {
    const { efectivo } = this.dependencias;
    return {
      antes: await efectivo.saldosAl(diaAnterior(rango.desde)),
      alFinal: await efectivo.saldosAl(rango.hasta),
      movimientos: await efectivo.movimientosDelRango(rango),
      diferencias: await efectivo.diferenciasAlDepositar(rango),
    };
  }

  private async contadoDe(operador: Operador, rango: Rango) {
    const { efectivo } = this.dependencias;
    const veTodas = (operador.recursosAlcanceTotal ?? []).includes(RECURSO_DE_CAJAS);
    return {
      contado: await efectivo.contadoSinCaja(rango),
      parcial: !veTodas && !(await efectivo.veLaCajaDirecta(operador.usuarioId)),
    };
  }
}
