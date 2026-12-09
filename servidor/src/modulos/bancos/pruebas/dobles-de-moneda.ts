import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { TipoDeCambioNoDisponible } from '../../core/monedas/dominio/errores.js';
import type { MotivoDelAnterior, TipoVigente } from '../../core/monedas/dominio/tipo-vigente.js';
import { ConversionDeMoneda } from '../aplicacion/conversion-de-moneda.js';
import type { ConsultasMovimientos } from '../aplicacion/puertos/consultas-movimientos.js';
import type { MonedasDeBancos, TiposDeCambioDeBancos } from '../aplicacion/puertos/puertos-de-moneda.js';

/** Un tipo de cambio de prueba: el valor de un día y, si se pide, qué tan anterior es respecto de la fecha pedida. */
export interface TipoDePrueba {
  referencia: string;
  /** Si el tipo que se entrega es del día pedido; por omisión sí. */
  fechaDelTipo?: string;
  motivoDelAnterior?: MotivoDelAnterior;
}

/** Los tipos de cambio que las pruebas fijan por moneda; lo que falta no está publicado. */
export class TiposDeCambioFijos implements TiposDeCambioDeBancos {
  readonly consultas: { moneda: string; fecha: string }[] = [];

  constructor(
    private readonly tipos: Record<string, TipoDePrueba> = { USD: { referencia: '7.5' }, EUR: { referencia: '8.5' } },
  ) {}

  async vigente(moneda: string, fecha: string): Promise<TipoVigente> {
    this.consultas.push({ moneda, fecha });
    const tipo = this.tipos[moneda];
    if (!tipo) throw new TipoDeCambioNoDisponible(moneda, fecha, null);
    const fechaDelTipo = tipo.fechaDelTipo ?? fecha;
    return {
      moneda,
      fecha,
      fechaDelTipo,
      referencia: tipo.referencia,
      compra: null,
      venta: null,
      origen: 'banguat',
      exacto: fechaDelTipo === fecha,
      motivoDelAnterior: tipo.motivoDelAnterior ?? null,
    };
  }
}

/** Las monedas extranjeras que las pruebas dan por disponibles (Multimoneda activo); sin ninguna, el módulo está inactivo. */
export class MonedasFijas implements MonedasDeBancos {
  constructor(private readonly codigos: string[] = ['USD', 'EUR']) {}

  async disponibles(_operador: Operador): Promise<string[]> {
    return this.codigos;
  }
}

/** La conversión de las pruebas: la moneda sale de las cuentas que el doble de movimientos conoce. */
export function conversionDePrueba(
  perfiles: Pick<ConsultasMovimientos, 'perfilDe'>,
  tiposDeCambio: TiposDeCambioDeBancos = new TiposDeCambioFijos(),
): ConversionDeMoneda {
  return new ConversionDeMoneda({ perfiles, tiposDeCambio });
}
