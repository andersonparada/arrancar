import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DatosDeAnticipo } from '../../../dominio/cobros/anticipos.js';
import { fotoDeSaldos } from '../../../dominio/cobros/clases-de-recibo.js';
import type { CobroNuevo } from '../../../dominio/cobros/cobro.js';
import { CobroRegistrado, destinoDelDinero } from '../../../dominio/cobros/eventos-de-cobros.js';
import { saldoAFavorDelCobro } from '../../../dominio/cobros/lineas-del-cobro.js';
import { datosDelMedioDeCaja } from '../../../dominio/cobros/medios-de-caja.js';
import type { PagoParaGuardar } from '../../puertos/puertos-de-ventas.js';
import type { DependenciasDeLosCobrosDeVenta } from './dependencias-de-cartera-de-venta.js';

/** Los pagos de una venta que entran a la cartera: como abono de su cargo o, sin cargo, como anticipo. */
export interface CobrosPorRegistrar {
  clienteId: string;
  cajaId: string;
  fecha: string;
  pagos: readonly PagoParaGuardar[];
  cargoId: string | null;
  anticipo: DatosDeAnticipo | null;
}

interface CobroDeUnPago {
  pago: PagoParaGuardar;
  grupoDePagoId: string | null;
}

/**
 * Cada pago de la venta deja su recibo de pago (§6.3); varios medios son un solo pago y van unidos por el grupo.
 * No crea movimiento de caja: el dinero ya cuenta en el turno como pago de la venta.
 */
export class CobrosDeVenta {
  constructor(private readonly dependencias: DependenciasDeLosCobrosDeVenta) {}

  async registrar(operador: Operador, datos: CobrosPorRegistrar): Promise<void> {
    const grupoDePagoId = datos.pagos.length > 1 ? randomUUID() : null;
    const eventos: CobroRegistrado[] = [];
    for (const pago of datos.pagos) {
      eventos.push(await this.grabar(operador, datos, { pago, grupoDePagoId }));
    }
    await this.dependencias.publicadorEventos.publicar(eventos);
  }

  private async grabar(operador: Operador, datos: CobrosPorRegistrar, uno: CobroDeUnPago) {
    const { cobros } = this.dependencias;
    const montoCentavos = aCentavos(uno.pago.monto);
    const lineas = datos.cargoId ? [{ cargoId: datos.cargoId, montoCentavos }] : [];
    const cobro = await this.armar(operador, datos, { ...uno, lineas });
    await cobros.agregar(cobro);
    await cobros.agregarAplicaciones(
      cobro,
      lineas.map((linea) => ({ ...linea, fecha: datos.fecha })),
    );
    return new CobroRegistrado({
      ...{ cobroId: cobro.id, empresaId: operador.empresaId, clienteId: cobro.clienteId, fecha: cobro.fecha },
      ...{ forma: cobro.forma, medio: cobro.medio, montoCentavos, movimientoId: null, retenciones: [] },
      destinoDelDinero: destinoDelDinero(cobro),
      aplicaciones: lineas,
      saldoAFavorCentavos: saldoAFavorDelCobro(montoCentavos, lineas),
      esAnticipo: cobro.anticipo !== null,
    });
  }

  /** El medio con su referencia, el número del recibo y la deuda antes y después. */
  private async armar(
    operador: Operador,
    datos: CobrosPorRegistrar,
    { pago, grupoDePagoId, lineas }: CobroDeUnPago & { lineas: { montoCentavos: number }[] },
  ): Promise<CobroNuevo> {
    const { numerador, deudas } = this.dependencias;
    const medio = await this.medioDe(pago);
    const recibo = { fecha: datos.fecha, clase: 'pago_de_control', cajaId: datos.cajaId } as const;
    const { numeracionId, numero, anio, numeroImpreso } = await numerador.siguiente(operador, recibo);
    const anterior = await deudas.de(datos.clienteId, 'pago_de_control');
    return {
      ...medio,
      ...fotoDeSaldos(anterior, lineas),
      ...{ id: randomUUID(), clienteId: datos.clienteId, claseDeRecibo: 'pago_de_control', grupoDePagoId },
      ...{ numeracionId, numero, anioDeNumero: anio, numeroImpreso },
      ...{ forma: 'caja', fecha: datos.fecha, montoCentavos: aCentavos(pago.monto), movimientoId: null },
      anticipo: datos.anticipo,
      caja: { cajaId: datos.cajaId, pagoDeVentaId: pago.id },
    };
  }

  private async medioDe({ medioId, referencia, bancoDelCheque }: PagoParaGuardar) {
    return datosDelMedioDeCaja(await this.dependencias.medios.medio(medioId), {
      referencia: referencia ?? undefined,
      bancoDelCheque: bancoDelCheque ?? undefined,
    });
  }
}
