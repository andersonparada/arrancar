import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TipoAnteriorSinConfirmar } from '../../../../core/monedas/dominio/errores.js';
import { TipoDeCambio } from '../../../../core/compartido/dominio/tipo-de-cambio.js';
import type { MonedaDeLaOrden } from '../../../../core/contratos/bancos.contratos.js';
import { MONEDA_DE_LIBROS } from '../../../dominio/conversion-de-moneda.js';
import { TarjetaEnQuetzalesNoPermitida } from '../../../dominio/errores-de-pago-con-tarjeta.js';
import { convertirPago, type EntradaDeConversion, type MonedaDelPago } from '../../../dominio/moneda-del-pago.js';
import { monedaDeLosCargos, tipoAcordadoDelPago } from '../../../dominio/reglas-de-moneda-del-pago.js';
import type { TiposDeCambioPorPagar } from '../../puertos/puertos-de-moneda.js';
import type { MovimientoCreado, PagosEnBancos } from '../../puertos/puertos-de-pagos.js';
import type { LineaRevisada } from './dependencias-de-pagos.js';
import type { PeticionDePago } from './peticion-de-pago.js';

type Dependencias = { bancos: Pick<PagosEnBancos, 'medios'>; tiposDeCambio: TiposDeCambioPorPagar };

/** La moneda de un pago antes de ordenar a Bancos: lo resuelto y lo que Bancos necesita saber de ella. */
export interface MonedaPlaneada {
  moneda: MonedaDelPago;
  entrada: EntradaDeConversion;
  /** La moneda que se espera de la cuenta y, si se cruza hacia una cuenta extranjera, lo acordado. */
  orden: MonedaDeLaOrden;
}

/**
 * Resuelve la moneda de un pago con cheque, nota de débito o tarjeta (diseño de Multimoneda §7.4 punto 5): la de sus cargos
 * (una sola), la de la cuenta de Bancos, el tipo (la referencia de la fecha, o el acordado si se cruza) y el equivalente en
 * quetzales de cada línea. No gasta ningún número en Bancos: solo lee sus cuentas.
 */
export class ResolutorDeMonedaDelPago {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws MonedasMezcladasEnElPago, TipoAnteriorSinConfirmar, PagoEntreMonedasExtranjeras, TipoDeCambioDelPagoNoEditable, TipoDeCambioInvalido, TipoDeCambioNoDisponible */
  async resolver(
    operador: Operador,
    { pedido, previas, fecha }: { pedido: PeticionDePago; previas: readonly LineaRevisada[]; fecha: string },
  ): Promise<MonedaPlaneada> {
    const cargos = monedaDeLosCargos(previas.map(({ fila }) => fila.documento.moneda));
    const cuenta = (await this.monedaDeLaCuenta(operador, pedido, fecha)) ?? cargos;
    await this.exigirTarjetaPermitida(operador, { pedido, cargos, cuenta });
    const acordado = tipoAcordadoDelPago(pedido.tipoDeCambio, { monedaDeLosCargos: cargos, monedaDeLaCuenta: cuenta });
    const extranjera = [cargos, cuenta].find((moneda) => moneda !== MONEDA_DE_LIBROS);
    const referencia = extranjera ? await this.referenciaDe(extranjera, { pedido, fecha, acordado }) : null;
    const entrada: EntradaDeConversion = {
      monedaDeLosCargos: cargos,
      monedaDeLaCuenta: cuenta,
      tipoDeCambio: acordado ?? referencia ?? '1',
      tipoDeReferencia: referencia,
      montosCentavos: previas.map(({ montoCentavos }) => montoCentavos),
    };
    const moneda = convertirPago(entrada);
    return { moneda, entrada, orden: ordenDeMoneda(moneda, pedido.confirmarTipoAnterior) };
  }

  /** U-4: una deuda extranjera con tarjeta en quetzales, solo si la empresa lo permite (encendido por omisión). */
  private async exigirTarjetaPermitida(
    operador: Operador,
    { pedido, cargos, cuenta }: { pedido: PeticionDePago; cargos: string; cuenta: string },
  ): Promise<void> {
    const cruzada = pedido.forma === 'tarjeta' && cargos !== MONEDA_DE_LIBROS && cuenta === MONEDA_DE_LIBROS;
    if (cruzada && !(await this.dependencias.tiposDeCambio.permiteTarjetaEnQuetzalesConDeudaExtranjera(operador)))
      throw new TarjetaEnQuetzalesNoPermitida();
  }

  /**
   * La referencia de la fecha. Si el pago la usa (no hay tipo acordado) y es el tipo anterior por falta de publicación,
   * se exige la confirmación del usuario (PU-10); con tipo acordado la referencia solo se muestra.
   * @throws TipoAnteriorSinConfirmar
   */
  private async referenciaDe(
    moneda: string,
    { pedido, fecha, acordado }: { pedido: PeticionDePago; fecha: string; acordado: string | null },
  ): Promise<string> {
    const vigente = await this.dependencias.tiposDeCambio.vigente(moneda, fecha);
    if (!acordado && vigente.motivoDelAnterior === 'falta_publicacion' && !pedido.confirmarTipoAnterior) {
      throw new TipoAnteriorSinConfirmar(moneda, fecha, vigente.fechaDelTipo);
    }
    return vigente.referencia;
  }

  /** Con la misma moneda extranjera, Bancos fija el tipo y el equivalente del movimiento: el pago guarda los suyos. */
  conMovimiento({ moneda, entrada }: MonedaPlaneada, movimiento: MovimientoCreado): MonedaDelPago {
    const deBancos = movimiento.moneda;
    const mismaExtranjera = moneda.moneda === moneda.monedaDeLosCargos && moneda.moneda !== MONEDA_DE_LIBROS;
    if (!deBancos || !mismaExtranjera) return moneda;
    const tipoDeCambio = TipoDeCambio.crear(deBancos.tipoDeCambio).valor;
    return convertirPago({
      ...entrada,
      tipoDeCambio,
      tipoDeReferencia: tipoDeCambio,
      equivalenteDeBancosCentavos: deBancos.montoEnQuetzalesCentavos,
    });
  }

  /** La moneda de la cuenta del pago según Bancos; `null` si no la ofrece (inactiva o ajena): Bancos la rechazará. */
  private async monedaDeLaCuenta(operador: Operador, pedido: PeticionDePago, fecha: string): Promise<string | null> {
    const { cuentas } = await this.dependencias.bancos.medios(operador, fecha, { conTarjetas: true });
    const cuenta =
      pedido.forma === 'cheque'
        ? cuentas.find(({ chequeras }) => chequeras.some(({ chequeraId }) => chequeraId === pedido.chequeraId))
        : cuentas.find(({ cuentaBancariaId }) => cuentaBancariaId === pedido.cuentaBancariaId);
    return cuenta?.moneda ?? null;
  }
}

/** Lo que Bancos recibe: la moneda esperada de la cuenta y, hacia una cuenta extranjera con tipo acordado, lo acordado. */
function ordenDeMoneda(moneda: MonedaDelPago, confirmarTipoAnterior?: boolean): MonedaDeLaOrden {
  const confirmacion = confirmarTipoAnterior ? { confirmarTipoAnterior } : {};
  const haciaUnaCuentaExtranjera = moneda.moneda !== MONEDA_DE_LIBROS && moneda.monedaDeLosCargos === MONEDA_DE_LIBROS;
  if (!haciaUnaCuentaExtranjera) return { monedaEsperada: moneda.moneda, ...confirmacion };
  return {
    ...confirmacion,
    monedaEsperada: moneda.moneda,
    tipoDeCambio: moneda.tipoDeCambio,
    montoEnQuetzalesCentavos: moneda.montoEnQuetzalesCentavos,
  };
}
