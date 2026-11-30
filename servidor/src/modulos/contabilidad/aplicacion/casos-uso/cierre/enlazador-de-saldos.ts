import type { SaldoDeAuxiliarEnlazado } from '../../../dominio/cierre/cuadratura.js';
import type { SaldosDeUnModulo } from '../../puertos/puertos-de-apertura.js';
import type { ResolutorDeEnlaces } from '../../puertos/puertos-de-hechos.js';

/** Lleva lo que informan los módulos (rol y llave) a la cuenta contable enlazada; la que no tiene enlace queda en `null`. */
export class EnlazadorDeSaldos {
  constructor(private readonly enlaces: ResolutorDeEnlaces) {}

  async enlazar(respuestas: readonly SaldosDeUnModulo[]): Promise<SaldoDeAuxiliarEnlazado[]> {
    const cuentaPorRolYLlave = new Map<string, string | null>();
    const saldos: SaldoDeAuxiliarEnlazado[] = [];
    for (const { modulo, saldos: respuesta } of respuestas) {
      for (const linea of respuesta.lineas) {
        const clave = `${linea.rol}|${linea.llave ?? ''}`;
        if (!cuentaPorRolYLlave.has(clave))
          cuentaPorRolYLlave.set(clave, await this.enlaces.cuentaDe(linea.rol, linea.llave));
        const { rol, llave, montoCentavos } = linea;
        saldos.push({
          modulo: respuesta.nombreDelModulo || modulo,
          rol,
          llave,
          montoCentavos,
          cuentaId: cuentaPorRolYLlave.get(clave) ?? null,
        });
      }
    }
    return saldos;
  }
}
