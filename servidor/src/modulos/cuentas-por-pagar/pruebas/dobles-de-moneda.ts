import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { TipoDeCambioNoDisponible } from '../../core/monedas/dominio/errores.js';
import type { MotivoDelAnterior, TipoVigente } from '../../core/monedas/dominio/tipo-vigente.js';
import type { MonedasDelSaldo, TiposDeCambioPorPagar } from '../aplicacion/puertos/puertos-de-moneda.js';

/** Las monedas extranjeras disponibles; vacío es «Multimoneda apagado». */
export class MonedasEnMemoria implements MonedasDelSaldo {
  codigos: string[] = [];

  disponibles(_operador: Operador): Promise<string[]> {
    return Promise.resolve(this.codigos);
  }
}

interface TipoGuardado {
  referencia: string;
  fechaDelTipo?: string;
  motivoDelAnterior?: MotivoDelAnterior;
}

/** Tipos por moneda; sin tipo guardado para la moneda lanza `TipoDeCambioNoDisponible`. Anota qué fechas pidió. */
export class TiposDeCambioEnMemoria implements TiposDeCambioPorPagar {
  readonly tipos = new Map<string, TipoGuardado>();
  readonly pedidos: Array<{ moneda: string; fecha: string }> = [];
  /** La configuración de la empresa: pedir confirmar el tipo anterior (U-2). */
  pedirConfirmacion = true;

  async pideConfirmarElTipoAnterior(): Promise<boolean> {
    return this.pedirConfirmacion;
  }

  /** La configuración de la empresa: pagar una deuda extranjera con tarjeta en quetzales (U-4). */
  tarjetaEnQuetzales = true;

  async permiteTarjetaEnQuetzalesConDeudaExtranjera(): Promise<boolean> {
    return this.tarjetaEnQuetzales;
  }

  /** La configuración de Multimoneda: avisar el corte que no es fin de mes (U-9). */
  avisarCorte = true;

  async avisaCorteQueNoEsFinDeMes(): Promise<boolean> {
    return this.avisarCorte;
  }

  vigente(moneda: string, fecha: string): Promise<TipoVigente> {
    this.pedidos.push({ moneda, fecha });
    const guardado = this.tipos.get(moneda);
    if (!guardado) return Promise.reject(new TipoDeCambioNoDisponible(moneda, fecha, null));
    const fechaDelTipo = guardado.fechaDelTipo ?? fecha;
    return Promise.resolve({
      moneda,
      fecha,
      fechaDelTipo,
      referencia: guardado.referencia,
      compra: null,
      venta: null,
      origen: 'banguat',
      exacto: fechaDelTipo === fecha,
      motivoDelAnterior: guardado.motivoDelAnterior ?? null,
    });
  }
}
