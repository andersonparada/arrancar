import { and, eq, isNull } from 'drizzle-orm';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Correlativos } from '../../../core/compartido/aplicacion/correlativos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { NumeradorDeRecibos, NumeroDeRecibo } from '../../aplicacion/puertos/puertos-de-cobros.js';
import { NumeracionCambiada, NumeracionNoDisponible } from '../../dominio/cobros/errores-de-cobros.js';
import { numeroImpresoDelRecibo } from '../../dominio/cobros/numero-del-recibo.js';
import { numeracionesDeControl } from './numeraciones-de-control.tablas.js';

interface NumeracionElegida {
  id: string;
  prefijo: string;
}

/**
 * Toma el siguiente número de la numeración activa de los recibos de cobro (§25.4). Elige la numeración con `for share`
 * (choca con editarla, inactivarla o reemplazarla) y la vuelve a elegir en una sentencia nueva: si alguien la reemplazó
 * entre las dos, se repite una vez y, si aun así no coinciden, falla con `numeracion_cambiada` en vez de usar otra.
 * El número sale de `core.correlativos`, que bloquea su fila hasta el `commit`: sin huecos si el cobro se deshace.
 */
export class NumeradorDeRecibosDrizzle implements NumeradorDeRecibos {
  constructor(private readonly correlativos: Correlativos) {}

  async siguiente(_operador: Operador, fecha: string): Promise<NumeroDeRecibo> {
    const numeracion = await this.elegir();
    const { numero, anio } = await this.correlativos.siguiente(
      `cuentas-por-cobrar.numeraciones.${numeracion.id}`,
      fecha,
    );
    return {
      numeracionId: numeracion.id,
      numero,
      anio,
      numeroImpreso: numeroImpresoDelRecibo({ prefijo: numeracion.prefijo, numero, anio }),
    };
  }

  private async elegir(): Promise<NumeracionElegida> {
    for (let intento = 0; intento < 2; intento += 1) {
      const primera = await this.consultar();
      const segunda = await this.consultar();
      if (primera?.id === segunda?.id) {
        if (primera === null) throw new NumeracionNoDisponible();
        return primera;
      }
    }
    throw new NumeracionCambiada();
  }

  /** La numeración general de los recibos de cobro; los cobros no tienen caja propia en este paso. */
  private async consultar(): Promise<NumeracionElegida | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: numeracionesDeControl.id, prefijo: numeracionesDeControl.prefijo })
      .from(numeracionesDeControl)
      .where(
        and(
          eq(numeracionesDeControl.documento, 'recibo_de_cobro'),
          eq(numeracionesDeControl.activa, true),
          isNull(numeracionesDeControl.formaId),
          isNull(numeracionesDeControl.cajaId),
        ),
      )
      .limit(1)
      .for('share');
    return fila ?? null;
  }
}
