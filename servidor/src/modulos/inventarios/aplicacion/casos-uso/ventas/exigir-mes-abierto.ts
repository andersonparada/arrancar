import { MesCerrado } from '../../../dominio/errores-de-kardex.js';
import { periodoDe } from '../../kardex/registrador-de-documento.js';
import type { MesesCerrados } from '../../puertos/entorno-del-kardex.js';

/**
 * La orden `inventarios.exigir_mes_abierto`: preguntar por el mes toma el candado compartido del cierre, que dura hasta
 * el fin de la transacción de quien la pide. Así nada de lo que aún no sale del kardex entra en un mes ya cerrado.
 */
export class ExigirMesAbierto {
  constructor(private readonly cierres: Pick<MesesCerrados, 'estaCerrado'>) {}

  /** @throws MesCerrado */
  async ejecutar(fecha: string): Promise<{ periodo: string }> {
    const periodo = periodoDe(fecha);
    if (await this.cierres.estaCerrado(periodo)) throw new MesCerrado(periodo);
    return { periodo };
  }
}
