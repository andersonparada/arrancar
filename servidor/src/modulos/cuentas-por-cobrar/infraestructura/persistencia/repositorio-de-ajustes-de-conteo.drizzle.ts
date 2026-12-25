import { and, asc, eq, getTableColumns, gte, inArray, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AjustesVigentes,
  AnulacionDeAjusteDeConteo,
  FilaDeAjusteDeConteo,
  RepositorioDeAjustesDeConteo,
} from '../../aplicacion/puertos/puertos-de-conteos.js';
import type { AjusteDeConteo } from '../../dominio/conteos/ajuste-de-conteo.js';
import type { AjusteVigente } from '../../dominio/conteos/papeles-atrasados.js';
import { ajustesDeConteo as tabla } from './ajustes-de-conteo.tablas.js';
import { nombreDe } from './directos-del-rango.consulta.js';

function aAjuste(fila: typeof tabla.$inferSelect): AjusteDeConteo {
  const { id, conteoId, fecha, tipo, destinoDelFaltante, motivo, estado } = fila;
  const montoCentavos = aCentavos(fila.monto);
  return { id, conteoId, fecha, tipo, destinoDelFaltante, motivo, estado, montoCentavos };
}

const consulta = () =>
  transaccionEnCurso()
    .select({ ajuste: getTableColumns(tabla), registradoPor: nombreDe(tabla.creadoPor) })
    .from(tabla);

function aFila({ ajuste, registradoPor }: Awaited<ReturnType<typeof consulta>>[number]): FilaDeAjusteDeConteo {
  const { fechaDeAnulacion, motivoDeAnulacion } = ajuste;
  const anulacion = fechaDeAnulacion === null ? null : { fecha: fechaDeAnulacion, motivo: motivoDeAnulacion! };
  return { ajuste: aAjuste(ajuste), registradoPorId: ajuste.creadoPor!, registradoPor, anulacion };
}

export class RepositorioDeAjustesDeConteoDrizzle implements RepositorioDeAjustesDeConteo, AjustesVigentes {
  async agregar(ajustes: readonly AjusteDeConteo[]): Promise<void> {
    const empresaId = sql<string>`nullif(current_setting('app.empresa_id', true), '')::uuid`;
    await transaccionEnCurso()
      .insert(tabla)
      .values(
        ajustes.map(({ montoCentavos, ...ajuste }) => ({ ...ajuste, empresaId, monto: deCentavos(montoCentavos) })),
      );
  }

  async bloquear(id: string): Promise<AjusteDeConteo | null> {
    const [fila] = await transaccionEnCurso().select().from(tabla).where(eq(tabla.id, id)).for('update');
    return fila ? aAjuste(fila) : null;
  }

  async marcarAnulado(id: string, { fecha, motivo, anuladoPor }: AnulacionDeAjusteDeConteo): Promise<void> {
    await transaccionEnCurso()
      .update(tabla)
      .set({
        estado: 'anulado',
        fechaDeAnulacion: fecha,
        anuladoEn: sql`now()`,
        anuladoPor,
        motivoDeAnulacion: motivo,
      })
      .where(eq(tabla.id, id));
  }

  async deLosConteos(conteoIds: readonly string[]): Promise<FilaDeAjusteDeConteo[]> {
    if (conteoIds.length === 0) return [];
    const filas = await consulta()
      .where(inArray(tabla.conteoId, [...conteoIds]))
      .orderBy(asc(tabla.creadoEn), asc(tabla.tipo));
    return filas.map(aFila);
  }

  async antecedentesDelSaldoInicial() {
    const [fila] = await transaccionEnCurso()
      .select({
        hayAjusteVigente: sql<boolean>`coalesce(bool_or(${tabla.estado} = 'vigente'), false)`,
        huboSaldoInicialAnulado: sql<boolean>`coalesce(bool_or(${tabla.tipo} = 'saldo_inicial' and ${tabla.estado} = 'anulado'), false)`,
      })
      .from(tabla);
    return fila!;
  }

  async desde(fecha: string): Promise<AjusteVigente[]> {
    return transaccionEnCurso()
      .select({ tipo: tabla.tipo, fecha: tabla.fecha, creadoEn: tabla.creadoEn })
      .from(tabla)
      .where(and(gte(tabla.fecha, fecha), eq(tabla.estado, 'vigente')));
  }
}
