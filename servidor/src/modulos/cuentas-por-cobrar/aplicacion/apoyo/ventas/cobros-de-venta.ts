import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  AplicacionDeCobroRegistrada,
  DestinoDelDineroDeUnCobro,
} from '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { DatosDeAnticipo } from '../../../dominio/cobros/anticipos.js';
import { fotoDeSaldos, type ClaseDeRecibo } from '../../../dominio/cobros/clases-de-recibo.js';
import type { CobroNuevo } from '../../../dominio/cobros/cobro.js';
import { CobroRegistrado, destinoDelDinero } from '../../../dominio/cobros/eventos-de-cobros.js';
import { saldoAFavorDelCobro } from '../../../dominio/cobros/lineas-del-cobro.js';
import { datosDelMedioDeCaja } from '../../../dominio/cobros/medios-de-caja.js';
import type { PagoParaGuardar } from '../../puertos/puertos-de-ventas.js';
import type { DependenciasDeLosCobrosDeVenta } from './dependencias-de-cartera-de-venta.js';

/** Los pagos de una venta que entran a la cartera: como abono de su cargo o, sin cargo, como anticipo. */
export interface CobrosPorRegistrar {
  ventaId: string;
  clienteId: string;
  cajaId: string;
  /** En la venta directa el recibo nace como cobro `directo`: el dinero no pasa por ningún turno (§24.3). */
  esDirecta: boolean;
  fecha: string;
  pagos: readonly PagoParaGuardar[];
  cargoId: string | null;
  anticipo: DatosDeAnticipo | null;
  /** `cobro` si la venta lleva factura; sin decir nada, `pago_de_control`. */
  claseDeRecibo?: ClaseDeRecibo;
  /**
   * La venta certificada: el recibo lleva la fecha del dinero, pero se aplica y se asienta con la de la factura, y
   * solo hasta lo que el cargo todavía debe; el resto queda a favor del cliente.
   */
  alCertificar?: { fecha: string; faltaCentavos: number };
}

/** El recibo que dejó un pago de la venta. */
export interface ReciboDeUnPagoDeVenta {
  pagoId: string;
  cobroId: string;
  montoCentavos: number;
  destinoDelDinero: DestinoDelDineroDeUnCobro;
}

interface CobroDeUnPago {
  pago: PagoParaGuardar;
  grupoDePagoId: string | null;
  /** Lo que este pago abona al cargo. */
  aplicadoCentavos: number;
}

/**
 * Cada pago de la venta deja su recibo de pago (§6.3); varios medios son un solo pago y van unidos por el grupo.
 * No crea movimiento de caja: el dinero ya cuenta en el turno como pago de la venta, o queda como cobro directo.
 */
export class CobrosDeVenta {
  constructor(private readonly dependencias: DependenciasDeLosCobrosDeVenta) {}

  async registrar(operador: Operador, datos: CobrosPorRegistrar): Promise<ReciboDeUnPagoDeVenta[]> {
    const grupoDePagoId = datos.pagos.length > 1 ? randomUUID() : null;
    const eventos: CobroRegistrado[] = [];
    const recibos: ReciboDeUnPagoDeVenta[] = [];
    let falta = datos.alCertificar?.faltaCentavos ?? Infinity;
    for (const pago of datos.pagos) {
      const aplicadoCentavos = Math.min(aCentavos(pago.monto), falta);
      falta -= aplicadoCentavos;
      const { cobro, lineas } = await this.grabar(operador, datos, { pago, grupoDePagoId, aplicadoCentavos });
      const destino = destinoDelDinero(cobro);
      const fechaContable = datos.alCertificar?.fecha;
      eventos.push(eventoDelCobro(operador, { cobro, lineas, destino, fechaContable }));
      recibos.push({
        ...{ pagoId: pago.id, cobroId: cobro.id },
        ...{ montoCentavos: cobro.montoCentavos, destinoDelDinero: destino },
      });
    }
    // Con todos los pagos aplicados: cada uno cambia lo que queda pendiente para los demás.
    for (const { cobroId } of recibos) await this.dependencias.cobros.fijarReserva(cobroId);
    await this.dependencias.publicadorEventos.publicar(eventos);
    return recibos;
  }

  private async grabar(operador: Operador, datos: CobrosPorRegistrar, uno: CobroDeUnPago) {
    const { cobros } = this.dependencias;
    const { cargoId } = datos;
    const fecha = datos.alCertificar?.fecha ?? datos.fecha;
    const montoCentavos = uno.aplicadoCentavos;
    const lineas = cargoId && montoCentavos > 0 ? [{ cargoId, montoCentavos, fecha }] : [];
    const cobro = await this.armar(operador, datos, { ...uno, lineas });
    await cobros.agregar(cobro);
    await cobros.agregarAplicaciones(cobro, lineas);
    return { cobro, lineas };
  }

  /** El medio con su referencia, el número del recibo y la deuda antes y después. */
  private async armar(
    operador: Operador,
    datos: CobrosPorRegistrar,
    { pago, grupoDePagoId, lineas }: Omit<CobroDeUnPago, 'aplicadoCentavos'> & { lineas: { montoCentavos: number }[] },
  ): Promise<CobroNuevo> {
    const { numerador, deudas } = this.dependencias;
    const medio = await this.medioDe(pago);
    const { claseDeRecibo = 'pago_de_control' } = datos;
    const recibo = { fecha: datos.fecha, clase: claseDeRecibo, cajaId: datos.cajaId };
    const { numeracionId, numero, anio, numeroImpreso } = await numerador.siguiente(operador, recibo);
    const anterior = await deudas.de(datos.clienteId, claseDeRecibo);
    return {
      ...medio,
      ...fotoDeSaldos(anterior, lineas),
      ...{ id: randomUUID(), clienteId: datos.clienteId, claseDeRecibo, grupoDePagoId },
      ...{ numeracionId, numero, anioDeNumero: anio, numeroImpreso },
      ...{ fecha: datos.fecha, montoCentavos: aCentavos(pago.monto), movimientoId: null },
      anticipo: datos.anticipo,
      ventaId: datos.ventaId,
      ...(datos.esDirecta
        ? { forma: 'directo' as const }
        : { forma: 'caja' as const, caja: { cajaId: datos.cajaId, pagoDeVentaId: pago.id } }),
    };
  }

  private async medioDe({ medioId, referencia, bancoDelCheque }: PagoParaGuardar) {
    return datosDelMedioDeCaja(await this.dependencias.medios.medio(medioId), {
      referencia: referencia ?? undefined,
      bancoDelCheque: bancoDelCheque ?? undefined,
    });
  }
}

interface CobroGrabado {
  cobro: CobroNuevo;
  lineas: AplicacionDeCobroRegistrada[];
  destino: DestinoDelDineroDeUnCobro;
  fechaContable: string | undefined;
}

function eventoDelCobro(operador: Operador, { cobro, lineas, destino, fechaContable }: CobroGrabado): CobroRegistrado {
  const { montoCentavos } = cobro;
  return new CobroRegistrado({
    ...(fechaContable ? { fechaContable } : {}),
    ...{ cobroId: cobro.id, empresaId: operador.empresaId, clienteId: cobro.clienteId, fecha: cobro.fecha },
    ...{ forma: cobro.forma, medio: cobro.medio, montoCentavos, movimientoId: null, retenciones: [] },
    cuentaBancariaId: null,
    destinoDelDinero: destino,
    ventaId: cobro.ventaId ?? null,
    aplicaciones: lineas,
    saldoAFavorCentavos: saldoAFavorDelCobro(montoCentavos, lineas),
    esAnticipo: cobro.anticipo !== null,
  });
}
