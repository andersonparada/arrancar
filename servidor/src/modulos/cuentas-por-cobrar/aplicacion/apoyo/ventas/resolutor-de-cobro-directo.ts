import type { CalculoDeVenta } from '../../../dominio/calculo-de-lineas.js';
import { CobroDirectoNoDisponible, VentaInvalida } from '../../../dominio/errores-de-ventas.js';
import type { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import type { CobroDirecto, EntradaDeVenta } from './venta-preparada.js';

/**
 * Las condiciones de vender en la caja directa, sin caja ni turno (§24.8-E, VU-P2): con Bancos solo se admite
 * efectivo, y sobre el tope de la empresa hace falta la autorización de una segunda persona.
 */
export class ResolutorDeCobroDirecto {
  constructor(
    private readonly dependencias: DependenciasDeVentas,
    private readonly autorizaciones: AutorizacionesDeVenta,
  ) {}

  /**
   * @returns el rastro del cobro directo, o `null` si la venta no es de la caja directa.
   * @throws CobroDirectoNoDisponible si hay Bancos y algún pago no es efectivo.
   * @throws AutorizacionRequerida o AutorizacionInvalida si pasa del tope y falta la autorización.
   */
  async resolver({
    entrada,
    calculo,
  }: {
    entrada: EntradaDeVenta;
    calculo: CalculoDeVenta;
  }): Promise<CobroDirecto | null> {
    if (!entrada.caja.esDirecta) return null;
    const medios = await this.revisarMedios(entrada);
    const montoEnCentavos = calculo.totalEnCentavos;
    const detalle = { montoEnCentavos, medios: medios.map(({ id, nombre }) => ({ id, nombre })) };
    const { operador } = entrada;
    const tope = await this.dependencias.paraVender.topeDeCobroDirectoEnCentavos(operador);
    if (montoEnCentavos <= tope) return { ...detalle, autorizadoPor: null, autoaprobado: false };
    const consumida = await this.gastarLaAutorizacion(entrada, montoEnCentavos);
    return { ...detalle, autorizadoPor: consumida.autorizadaPor, autoaprobado: consumida.autoaprobada };
  }

  private async revisarMedios(entrada: EntradaDeVenta) {
    const medios = await this.mediosDe(entrada);
    this.exigirReferencias(entrada, medios);
    const hayBancos = await this.dependencias.paraVender.bancosContratados(entrada.operador.cuentaId);
    if (hayBancos && medios.some((medio) => !medio.esEfectivo)) {
      throw new CobroDirectoNoDisponible('Con Bancos, la venta directa solo se cobra en efectivo.');
    }
    return medios;
  }

  /** Todo pago directo que no es efectivo lleva su referencia, aunque el medio no la pida (§24.8-E.1). */
  private exigirReferencias({ solicitud }: EntradaDeVenta, medios: { id: string; esEfectivo: boolean }[]): void {
    const sinEfectivo = new Set(medios.filter((medio) => !medio.esEfectivo).map((medio) => medio.id));
    const sinReferencia = solicitud.pagos.some((pago) => sinEfectivo.has(pago.medioId) && !pago.referencia?.trim());
    if (sinReferencia)
      throw new VentaInvalida('En la venta directa, todo pago que no es efectivo lleva su referencia.');
  }

  private gastarLaAutorizacion({ operador, solicitud }: EntradaDeVenta, montoEnCentavos: number) {
    return this.autorizaciones.gastar(operador, {
      autorizacionId: solicitud.autorizacionDeCobroDirectoId,
      operacion: {
        accion: 'cobro_directo_sobre_tope',
        cajaId: solicitud.cajaId,
        referencia: solicitud.claveDeIdempotencia,
        montoEnCentavos,
      },
    });
  }

  private async mediosDe({ solicitud }: EntradaDeVenta) {
    const ids = [...new Set(solicitud.pagos.map((pago) => pago.medioId))];
    const medios = await this.dependencias.paraVender.mediosDePago(ids);
    return medios.map((medio) => ({ id: medio.id.valor, nombre: medio.nombre, esEfectivo: medio.esEfectivo }));
  }
}
