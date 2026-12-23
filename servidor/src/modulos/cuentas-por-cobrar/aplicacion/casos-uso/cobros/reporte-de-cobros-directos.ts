import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDelReporteDeDirectos } from '../../apoyo/cobros/dependencias-de-cobros.js';
import {
  armarReporteDeDirectos,
  type ReporteDeCobrosDirectosDto,
} from '../../apoyo/cobros/armar-reporte-de-directos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export type { ReporteDeCobrosDirectosDto };

/** El día anterior a una fecha ISO. */
function diaAnterior(fecha: string): string {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() - 1);
  return dia.toISOString().slice(0, 10);
}

/** El reporte «Cobrado sin caja ni banco» (§24.8-E, condición 5): no se puede apagar. */
export class ReporteDeCobrosDirectos extends CasoDeUsoConFuncion<
  { desde: string; hasta: string },
  ReporteDeCobrosDirectosDto
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDelReporteDeDirectos) {
    super(dependencias.guardia);
  }

  protected async correr(
    _operador: Operador,
    rango: { desde: string; hasta: string },
  ): Promise<ReporteDeCobrosDirectosDto> {
    const { cobros, efectivo } = this.dependencias;
    const filas = await cobros.directosDelRango(rango);
    const devoluciones = await efectivo.devolucionesDelRango(rango);
    const conRecibo = devoluciones.flatMap(({ cobroId }) => (cobroId ? [cobroId] : []));
    const origenes = await cobros.origenDeVentaDe([...filas.map(({ cobro }) => cobro.id), ...conRecibo]);
    const antes = await efectivo.saldosAl(diaAnterior(rango.desde));
    const alFinal = await efectivo.saldosAl(rango.hasta);
    return armarReporteDeDirectos(rango, { filas, devoluciones, origenes, antes, alFinal });
  }
}
