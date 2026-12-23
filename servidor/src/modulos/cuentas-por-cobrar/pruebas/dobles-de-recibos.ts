import type {
  DeudaPorClase,
  NumeradorDeRecibos,
  NumeroDeRecibo,
  ReciboPorNumerar,
} from '../aplicacion/puertos/puertos-de-cobros.js';
import type { ClaseDeRecibo } from '../dominio/cobros/clases-de-recibo.js';
import { numeroImpresoDelRecibo } from '../dominio/cobros/numero-del-recibo.js';

/** Numera cada clase por su lado, con `RC` para los recibos de cobro y `RP` para los de pago. */
export class NumeradorEnMemoria implements NumeradorDeRecibos {
  private readonly ultimos = new Map<ClaseDeRecibo, number>();
  readonly numeracionId = crypto.randomUUID();
  readonly pedidos: ReciboPorNumerar[] = [];

  async siguiente(_operador: unknown, recibo: ReciboPorNumerar): Promise<NumeroDeRecibo> {
    this.pedidos.push(recibo);
    const numero = (this.ultimos.get(recibo.clase) ?? 0) + 1;
    this.ultimos.set(recibo.clase, numero);
    const prefijo = recibo.clase === 'cobro' ? 'RC' : 'RP';
    const numeroImpreso = numeroImpresoDelRecibo({ prefijo, numero, anio: 0 });
    return { numeracionId: this.numeracionId, numero, anio: 0, numeroImpreso };
  }
}

/** Lo que el cliente debe de cada clase, fijado por la prueba. */
export class DeudaEnMemoria implements DeudaPorClase {
  readonly deudas = new Map<ClaseDeRecibo, number>();

  async de(_clienteId: string, clase: ClaseDeRecibo): Promise<number> {
    return this.deudas.get(clase) ?? 0;
  }
}
