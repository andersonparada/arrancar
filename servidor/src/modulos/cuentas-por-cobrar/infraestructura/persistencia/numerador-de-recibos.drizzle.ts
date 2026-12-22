import { and, eq, isNull, or, sql } from 'drizzle-orm';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Correlativos } from '../../../core/compartido/aplicacion/correlativos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  NumeradorDeRecibos,
  NumeroDeRecibo,
  ReciboPorNumerar,
} from '../../aplicacion/puertos/puertos-de-cobros.js';
import { NumeracionCambiada, NumeracionNoDisponible } from '../../dominio/cobros/errores-de-cobros.js';
import { numeroImpresoDelRecibo } from '../../dominio/cobros/numero-del-recibo.js';
import { numeracionesDeControl } from './numeraciones-de-control.tablas.js';

const DOCUMENTOS = { cobro: 'recibo_de_cobro', pago_de_control: 'recibo_de_pago' } as const;

interface NumeracionElegida {
  id: string;
  prefijo: string;
}

/**
 * Toma el siguiente número de la numeración activa de los recibos de cobro o de pago (§25.4): la de la caja, si la
 * hay, gana sobre la general. Elige con `for share` (choca con editarla, inactivarla o reemplazarla) y la vuelve a
 * elegir en una sentencia nueva: si alguien la reemplazó entre las dos, se repite una vez y, si aun así no coinciden,
 * falla con `numeracion_cambiada` en vez de usar otra. El número sale de `core.correlativos`, que bloquea su fila hasta
 * el `commit`: sin huecos si el cobro se deshace.
 */
export class NumeradorDeRecibosDrizzle implements NumeradorDeRecibos {
  constructor(private readonly correlativos: Correlativos) {}

  async siguiente(_operador: Operador, recibo: ReciboPorNumerar): Promise<NumeroDeRecibo> {
    const numeracion = await this.elegir(recibo);
    const { numero, anio } = await this.correlativos.siguiente(
      `cuentas-por-cobrar.numeraciones.${numeracion.id}`,
      recibo.fecha,
    );
    return {
      numeracionId: numeracion.id,
      numero,
      anio,
      numeroImpreso: numeroImpresoDelRecibo({ prefijo: numeracion.prefijo, numero, anio }),
    };
  }

  private async elegir(recibo: ReciboPorNumerar): Promise<NumeracionElegida> {
    for (let intento = 0; intento < 2; intento += 1) {
      const primera = await this.consultar(recibo);
      const segunda = await this.consultar(recibo);
      if (primera?.id === segunda?.id) {
        if (primera === null) throw new NumeracionNoDisponible();
        return primera;
      }
    }
    throw new NumeracionCambiada();
  }

  private async consultar({ clase, cajaId }: ReciboPorNumerar): Promise<NumeracionElegida | null> {
    const general = isNull(numeracionesDeControl.cajaId);
    const [fila] = await transaccionEnCurso()
      .select({ id: numeracionesDeControl.id, prefijo: numeracionesDeControl.prefijo })
      .from(numeracionesDeControl)
      .where(
        and(
          eq(numeracionesDeControl.documento, DOCUMENTOS[clase]),
          eq(numeracionesDeControl.activa, true),
          isNull(numeracionesDeControl.formaId),
          cajaId === null ? general : or(eq(numeracionesDeControl.cajaId, cajaId), general),
        ),
      )
      .orderBy(sql`${numeracionesDeControl.cajaId} nulls last`)
      .limit(1)
      .for('share');
    return fila ?? null;
  }
}
