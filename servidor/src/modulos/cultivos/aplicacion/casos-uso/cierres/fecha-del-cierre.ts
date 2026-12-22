import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  FechaDeCierreAnterior,
  FechaDeCierreCerrada,
  MovimientoPosteriorAlCierre,
} from '../../../dominio/errores-de-cierres.js';
import { CicloInvalido } from '../../../dominio/errores-de-ciclos.js';
import type { SolicitudDeCierre } from '../../dto/cierre.dto.js';
import type { DependenciasDeCierres } from './dependencias-de-cierres.js';

/** La fecha más tardía de las dadas; nula si todas lo son. */
export const mayorFecha = (fechas: ReadonlyArray<string | null>): string | null =>
  fechas.reduce<string | null>((m, fecha) => (fecha !== null && (m === null || fecha > m) ? fecha : m), null);

/** Elige y revisa la fecha del cierre: el corte del período (NIIF para las Pymes 2.36, 13.5 y 13.8). */
export class FechaDelCierre {
  constructor(private readonly dependencias: DependenciasDeCierres) {}

  /**
   * La fecha pedida (o hoy, la de la última cosecha o la del último movimiento) ya revisada.
   * @throws CicloInvalido si es futura.
   * @throws FechaDeCierreAnterior si es anterior a la última cosecha o pérdida.
   * @throws MovimientoPosteriorAlCierre si el ciclo tiene costos o cosechas con fecha del hecho posterior.
   * @throws FechaDeCierreCerrada si cae en un período cerrado.
   */
  async elegir(
    operador: Operador,
    entrada: { ciclo: Ciclo; solicitud: SolicitudDeCierre; ultima: string | null },
  ): Promise<string> {
    const { ciclo, solicitud, ultima } = entrada;
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = solicitud.fecha ?? (await this.pedida(ciclo, { solicitud, ultima, hoy }));
    if (fecha > hoy) throw new CicloInvalido('La fecha del cierre no puede ser futura.');
    if (ultima !== null && fecha < ultima) throw new FechaDeCierreAnterior(ultima);
    const posteriores = await this.dependencias.costos.movimientosDespuesDe(ciclo.id.valor, fecha);
    if (posteriores.length > 0) throw new MovimientoPosteriorAlCierre({ fecha, movimientos: posteriores });
    const abierto = await this.dependencias.fechas.primerDiaAbierto(operador, fecha);
    if (abierto !== null) throw new FechaDeCierreCerrada(abierto);
    return fecha;
  }

  /**
   * La fecha que la pantalla propone según `cultivos.cierre.fecha_sugerida`: hoy, o la más tardía entre la última
   * cosecha y el último movimiento del ciclo. Nula si su período está cerrado.
   */
  async sugerida(operador: Operador, entrada: { ciclo: Ciclo; ultima: string | null }): Promise<string | null> {
    const { configuracion, costos, reloj, fechas } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const modo = await configuracion.fechaSugerida(operador);
    const movimiento = modo === 'hoy' ? null : await costos.ultimoMovimiento(entrada.ciclo.id.valor);
    const candidata = mayorFecha([entrada.ultima, movimiento]) ?? hoy;
    const fecha = modo === 'hoy' || candidata > hoy ? hoy : candidata;
    return (await fechas.primerDiaAbierto(operador, fecha)) === null ? fecha : null;
  }

  private async pedida(
    ciclo: Ciclo,
    entrada: { solicitud: SolicitudDeCierre; ultima: string | null; hoy: string },
  ): Promise<string> {
    const { solicitud, ultima, hoy } = entrada;
    if (solicitud.enLaFechaDelUltimoMovimiento) {
      const movimiento = await this.dependencias.costos.ultimoMovimiento(ciclo.id.valor);
      return mayorFecha([ultima, movimiento]) ?? hoy;
    }
    return solicitud.enLaFechaDeLaUltimaCosecha && ultima ? ultima : hoy;
  }
}
