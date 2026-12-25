import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CobroDirectoNoDisponible, VentaInvalida } from '../../../dominio/errores-de-ventas.js';
import { avisosDelDineroRecibido } from '../../../dominio/conteos/papeles-atrasados.js';
import type { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import type { CobroDirecto } from './venta-preparada.js';

/** El dinero que la venta directa recibe, al vender o al entregar un pedido. */
export interface CobroDirectoPorResolver {
  operador: Operador;
  cajaId: string;
  /** La del dinero: la de la venta, u hoy al entregar. */
  fecha: string;
  /** Liga la autorización: la clave al vender, la venta al entregar. */
  referencia: string;
  pagos: readonly { medioId: string; referencia?: string | null | undefined }[];
  /** Lo que de verdad se recibe, no el total de la venta. */
  montoEnCentavos: number;
  autorizacionId: string | null;
}

/**
 * Las condiciones de recibir dinero en la caja directa, sin caja ni turno (§24.8-E, VU-P2): con Bancos solo se admite
 * efectivo, lo que no es efectivo lleva referencia y sobre el tope de la empresa hace falta una segunda persona.
 */
export class ResolutorDeCobroDirecto {
  constructor(
    private readonly dependencias: DependenciasDeVentas,
    private readonly autorizaciones: AutorizacionesDeVenta,
  ) {}

  /**
   * @returns el rastro del cobro directo.
   * @throws CobroDirectoNoDisponible si hay Bancos y algún pago no es efectivo.
   * @throws AutorizacionRequerida o AutorizacionInvalida si pasa del tope y falta la autorización.
   */
  async resolver(cobro: CobroDirectoPorResolver): Promise<CobroDirecto> {
    const medios = await this.revisarMedios(cobro);
    const avisos = await this.avisosDelEfectivo(cobro.fecha, medios);
    const { operador, montoEnCentavos } = cobro;
    const detalle = { montoEnCentavos, avisos, medios: medios.map(({ id, nombre }) => ({ id, nombre })) };
    const tope = await this.dependencias.paraVender.topeDeCobroDirectoEnCentavos(operador);
    if (montoEnCentavos <= tope) return { ...detalle, autorizadoPor: null, autoaprobado: false };
    const consumida = await this.gastarLaAutorizacion(cobro);
    return { ...detalle, autorizadoPor: consumida.autorizadaPor, autoaprobado: consumida.autoaprobada };
  }

  private async revisarMedios({ operador, pagos }: CobroDirectoPorResolver) {
    const medios = await this.mediosDe(pagos);
    this.exigirReferencias(pagos, medios);
    const hayBancos = await this.dependencias.paraVender.bancosContratados(operador.cuentaId);
    if (hayBancos && medios.some((medio) => !medio.esEfectivo)) {
      throw new CobroDirectoNoDisponible(
        'Con Bancos, la venta directa solo se cobra en efectivo: venda o tome el pedido al crédito y registre el dinero en Cobrar.',
      );
    }
    return medios;
  }

  /** @throws DineroYaAnotadoComoSobrante */
  private async avisosDelEfectivo(fecha: string, medios: { esEfectivo: boolean }[]): Promise<string[]> {
    if (!medios.some((medio) => medio.esEfectivo)) return [];
    return avisosDelDineroRecibido(fecha, await this.dependencias.ajustesDeConteo.desde(fecha));
  }

  /** Todo pago directo que no es efectivo lleva su referencia, aunque el medio no la pida (§24.8-E.1). */
  private exigirReferencias(pagos: CobroDirectoPorResolver['pagos'], medios: { id: string; esEfectivo: boolean }[]) {
    const sinEfectivo = new Set(medios.filter((medio) => !medio.esEfectivo).map((medio) => medio.id));
    const sinReferencia = pagos.some((pago) => sinEfectivo.has(pago.medioId) && !pago.referencia?.trim());
    if (sinReferencia)
      throw new VentaInvalida('En la venta directa, todo pago que no es efectivo lleva su referencia.');
  }

  private gastarLaAutorizacion({ operador, cajaId, referencia, ...cobro }: CobroDirectoPorResolver) {
    return this.autorizaciones.gastar(operador, {
      autorizacionId: cobro.autorizacionId,
      operacion: {
        accion: 'cobro_directo_sobre_tope',
        cajaId,
        referencia,
        montoEnCentavos: cobro.montoEnCentavos,
      },
    });
  }

  private async mediosDe(pagos: CobroDirectoPorResolver['pagos']) {
    const ids = [...new Set(pagos.map((pago) => pago.medioId))];
    const medios = await this.dependencias.paraVender.mediosDePago(ids);
    return medios.map((medio) => ({ id: medio.id.valor, nombre: medio.nombre, esEfectivo: medio.esEfectivo }));
  }
}
