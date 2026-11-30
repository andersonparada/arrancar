import type { ResolutorDeEnlaces } from '../../puertos/puertos-de-hechos.js';
import type { SaldoDeLaPuente } from '../../puertos/puertos-de-impresion.js';
import type { ConsultasDeSaldos } from '../../puertos/puertos-de-reportes.js';

/** El saldo de la cuenta enlazada a la puente de apertura, tal como lo dice el mayor al corte (Debe − Haber). */
export class SaldoDeLaPuenteEnElMayor implements SaldoDeLaPuente {
  constructor(
    private readonly enlaces: ResolutorDeEnlaces,
    private readonly saldos: ConsultasDeSaldos,
  ) {}

  async alCorte(corte: string): Promise<number> {
    const cuentaId = await this.enlaces.cuentaDe('puente_de_apertura', null);
    if (cuentaId === null) return 0;
    return (await this.saldos.saldoAFecha(corte, [cuentaId])).get(cuentaId) ?? 0;
  }
}
