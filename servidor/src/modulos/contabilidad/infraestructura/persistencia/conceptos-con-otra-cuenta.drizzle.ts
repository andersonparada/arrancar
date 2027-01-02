import { and, eq, inArray, isNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { RECURSO_DE_VENTAS } from '../../dominio/hechos/reglas/ventas-dinero.js';
import { enlaces } from './enlaces.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const ROL = 'ingresos_por_ventas';

/** La venta ya tiene en su partida una línea de ingreso en esa cuenta. */
async function seAnotoEn(ventaId: string, cuentaId: string): Promise<boolean> {
  const [linea] = await transaccionEnCurso()
    .select({ id: lineasDePartida.id })
    .from(lineasDePartida)
    .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
    .where(
      and(
        eq(partidas.origenModulo, RECURSO_DE_VENTAS),
        eq(partidas.origenDocumentoId, ventaId),
        eq(lineasDePartida.rol, ROL),
        eq(lineasDePartida.cuentaId, cuentaId),
      ),
    )
    .limit(1);
  return linea !== undefined;
}

export class ConceptosConOtraCuentaDrizzle {
  async leer(ventaId: string, conceptoIds: readonly string[]): Promise<string[]> {
    const tx = transaccionEnCurso();
    const [general] = await tx
      .select({ cuentaId: enlaces.cuentaId })
      .from(enlaces)
      .where(and(eq(enlaces.rol, ROL), isNull(enlaces.llave)));
    if (!general || conceptoIds.length === 0 || !(await seAnotoEn(ventaId, general.cuentaId))) return [];
    const propios = await tx
      .select({ llave: enlaces.llave, cuentaId: enlaces.cuentaId })
      .from(enlaces)
      .where(and(eq(enlaces.rol, ROL), inArray(enlaces.llave, [...conceptoIds])));
    return propios.filter(({ cuentaId }) => cuentaId !== general.cuentaId).map(({ llave }) => llave!);
  }
}
