import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { fechaDeVenta, motivoDeRetrofecha, type FechaDeVenta } from '../../../dominio/motivo-y-fecha-de-venta.js';
import { tienePermiso } from '../../tiene-permiso.js';
import type { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import type { EntradaDeVenta, RetrofechaDeVenta } from './venta-preparada.js';

export const PERMISO_RETROFECHAR = 'cuentas-por-cobrar.ventas.retrofechar';

/**
 * La fecha de la venta la pone el servidor (S-24). Otra fecha exige `ventas.retrofechar` y su motivo, y, si es de un año
 * anterior y la empresa reinicia sus números cada año, la autorización de una segunda persona (SEG-NC3).
 */
export class ResolutorDeFecha {
  constructor(
    private readonly dependencias: Pick<DependenciasDeVentas, 'reloj' | 'reinicioAnual'>,
    private readonly autorizaciones: AutorizacionesDeVenta,
  ) {}

  /**
   * @throws AccesoDenegado si retrofecha sin el permiso.
   * @throws FechaDeVentaInvalida si la fecha es futura o falta el motivo.
   * @throws AutorizacionRequerida o AutorizacionInvalida si falta la de un año anterior.
   */
  async resolver({
    operador,
    solicitud,
    asignaciones,
  }: EntradaDeVenta): Promise<{ fecha: FechaDeVenta; retrofecha: RetrofechaDeVenta | null }> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = fechaDeVenta({ hoy, pedida: solicitud.fecha });
    if (!fecha.retrofechada) return { fecha, retrofecha: null };
    if (!tienePermiso(asignaciones, PERMISO_RETROFECHAR)) {
      throw new AccesoDenegado('Registrar una venta con otra fecha exige un permiso especial.');
    }
    const motivo = motivoDeRetrofecha(solicitud.motivoDeRetrofecha);
    if (fecha.deAnioAnterior && (await this.dependencias.reinicioAnual.aplica(operador))) {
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
    return { fecha, retrofecha: { motivo, deAnioAnterior: fecha.deAnioAnterior } };
  }
}
