import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MonedaNoDisponible, TipoAnteriorSinConfirmar } from '../../../../core/monedas/dominio/errores.js';
import { MONEDA_DE_LIBROS } from '../../../dominio/conversion-de-moneda.js';
import { sumarDias } from '../../../dominio/fechas-de-corte.js';
import type { ConversionDelSaldo } from '../../../dominio/saldo-inicial.js';
import type { SolicitudDeSaldoInicial } from '../../dto/saldo-inicial.dto.js';
import type { MonedasDelSaldo, TiposDeCambioPorPagar } from '../../puertos/puertos-de-moneda.js';

const EN_QUETZALES: ConversionDelSaldo = { moneda: MONEDA_DE_LIBROS, tipoDeCambio: '1', fechaDelTipoDeCambio: null };

interface Dependencias {
  monedas: MonedasDelSaldo;
  tiposDeCambio: TiposDeCambioPorPagar;
}

/**
 * La moneda de un saldo inicial y su tipo: la referencia de la **fecha de corte** (el día anterior a la fecha de inicio),
 * que no se edita (V-7 del diseño de Multimoneda). Otra moneda que quetzales requiere Multimoneda activo y la moneda
 * disponible.
 */
export class ResolutorDeMonedaDelSaldo {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws MonedaNoDisponible si la moneda no está entre las disponibles (o Multimoneda está apagado).
   * @throws TipoDeCambioNoDisponible si no hay tipo utilizable para el corte.
   * @throws TipoAnteriorSinConfirmar si se usaría un tipo anterior por falta de publicación y no se confirmó.
   */
  async resolver(
    operador: Operador,
    solicitud: Pick<SolicitudDeSaldoInicial, 'moneda' | 'confirmarTipoAnterior'>,
    fechaDeInicio: string,
  ): Promise<ConversionDelSaldo> {
    const moneda = (solicitud.moneda ?? MONEDA_DE_LIBROS).toUpperCase();
    if (moneda === MONEDA_DE_LIBROS) return EN_QUETZALES;
    const disponibles = await this.dependencias.monedas.disponibles(operador);
    if (!disponibles.includes(moneda)) throw new MonedaNoDisponible(moneda);
    const corte = sumarDias(fechaDeInicio, -1);
    const vigente = await this.dependencias.tiposDeCambio.vigente(moneda, corte);
    if (vigente.motivoDelAnterior === 'falta_publicacion' && !solicitud.confirmarTipoAnterior) {
      throw new TipoAnteriorSinConfirmar(moneda, corte, vigente.fechaDelTipo);
    }
    return { moneda, tipoDeCambio: vigente.referencia, fechaDelTipoDeCambio: vigente.fechaDelTipo };
  }
}
