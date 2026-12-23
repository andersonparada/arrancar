import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fechaDeVenta, motivoDeRetrofecha, type FechaDeVenta } from '../../../dominio/motivo-y-fecha-de-venta.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { exigirDesdeElInicio } from '../fecha-desde-el-inicio.js';
import type { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { claseParaElInicio } from './venta-desde-el-inicio.js';
import type { EntradaDeVenta, RetrofechaDeVenta } from './venta-preparada.js';

export const PERMISO_RETROFECHAR = 'cuentas-por-cobrar.ventas.retrofechar';

/**
 * La fecha de la venta la pone el servidor (S-24). Otra fecha exige `ventas.retrofechar` y su motivo, y, si es de un año
 * anterior y la empresa reinicia sus números cada año, la autorización de una segunda persona (SEG-NC3). No se vende
 * antes de la fecha de inicio, con ningún permiso, salvo un pedido sin anticipo.
 */
export class ResolutorDeFecha {
  constructor(
    private readonly dependencias: Pick<DependenciasDeVentas, 'reloj' | 'reinicioAnual' | 'cargaInicial'>,
    private readonly autorizaciones: AutorizacionesDeVenta,
  ) {}

  /**
   * @throws AccesoDenegado si retrofecha sin el permiso.
   * @throws FechaDeVentaInvalida si la fecha es futura o falta el motivo.
   * @throws FechaAnteriorAlInicio si la venta (o el día de hoy) es anterior a la fecha de inicio.
   * @throws AutorizacionRequerida o AutorizacionInvalida si falta la de un año anterior.
   */
  async resolver({
    operador,
    solicitud,
    asignaciones,
  }: EntradaDeVenta): Promise<{ fecha: FechaDeVenta; retrofecha: RetrofechaDeVenta | null }> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = fechaDeVenta({ hoy, pedida: solicitud.fecha });
    if (fecha.retrofechada && !tienePermiso(asignaciones, PERMISO_RETROFECHAR)) {
      throw new AccesoDenegado('Registrar una venta con otra fecha exige un permiso especial.');
    }
    await this.exigirElInicio(operador, solicitud, { fecha: fecha.fecha, hoy });
    if (!fecha.retrofechada) return { fecha, retrofecha: null };
    const motivo = motivoDeRetrofecha(solicitud.motivoDeRetrofecha);
    if (fecha.deAnioAnterior) await this.exigirAutorizacionDeAnio(operador, solicitud);
    return { fecha, retrofecha: { motivo, deAnioAnterior: fecha.deAnioAnterior } };
  }

  private async exigirAutorizacionDeAnio(operador: Operador, solicitud: EntradaDeVenta['solicitud']): Promise<void> {
    if (!(await this.dependencias.reinicioAnual.aplica(operador))) return;
    await this.autorizaciones.gastar(operador, {
      autorizacionId: solicitud.autorizacionDeRetrofechaId,
      operacion: {
        accion: 'retrofechar_a_anio_cerrado',
        cajaId: solicitud.cajaId,
        referencia: solicitud.claveDeIdempotencia,
        montoEnCentavos: null,
      },
    });
  }

  private async exigirElInicio(
    operador: Operador,
    solicitud: EntradaDeVenta['solicitud'],
    { fecha, hoy }: { fecha: string; hoy: string },
  ): Promise<void> {
    const clase = claseParaElInicio(solicitud);
    if (!clase) return;
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, venta: { clase, hoy } });
  }
}
