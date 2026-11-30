import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { MotivoDelAnterior, TipoVigente } from '../../core/monedas/dominio/tipo-vigente.js';
import { TipoDeCambioNoDisponible } from '../../core/monedas/dominio/errores.js';
import type { MonedasDelDocumento, TiposDeCambioDelDocumento } from '../aplicacion/puertos/puertos-de-moneda.js';

/** Las monedas extranjeras disponibles; vacío es «Multimoneda apagado». */
export class MonedasEnMemoria implements MonedasDelDocumento {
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

/** Tipos por moneda; sin tipo guardado para la moneda lanza `TipoDeCambioNoDisponible`. */
export class TiposDeCambioEnMemoria implements TiposDeCambioDelDocumento {
  readonly tipos = new Map<string, TipoGuardado>();

  vigente(moneda: string, fecha: string): Promise<TipoVigente> {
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
