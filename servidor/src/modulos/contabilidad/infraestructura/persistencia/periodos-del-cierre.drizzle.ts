import { and, asc, desc, eq, lt, ne, sql } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DatosDelCierre,
  PeriodoBloqueado,
  PeriodoListado,
  PeriodosDelCierre,
} from '../../aplicacion/puertos/puertos-de-cierre.js';
import { fechasDeClave } from '../../dominio/cierre/calendario-de-cierre.js';
import { Periodo, type ClaveDePeriodo } from '../../dominio/periodo.js';
import { periodos } from './periodos.tablas.js';

const deLaClave = ({ ejercicio, mes }: ClaveDePeriodo) => and(eq(periodos.ejercicio, ejercicio), eq(periodos.mes, mes));

type FilaDePeriodo = typeof periodos.$inferSelect;

function aPeriodo(fila: FilaDePeriodo): Periodo {
  return Periodo.reconstruir({
    ejercicio: fila.ejercicio,
    mes: fila.mes,
    desde: fila.desde,
    hasta: fila.hasta,
    estado: fila.estado,
    vecesReabierto: fila.vecesReabierto,
    definitivoPor: fila.definitivoPor,
  });
}

function aConstancia(fila: FilaDePeriodo): PeriodoBloqueado['constancia'] {
  if (!fila.cerradoEn) return null;
  return {
    cerradoEn: fila.cerradoEn,
    cerradoPor: fila.cerradoPor,
    motivoDeCierre: fila.motivoDeCierre,
    revision: fila.revision,
  };
}

const aListado = (fila: FilaDePeriodo): PeriodoListado => ({
  ejercicio: fila.ejercicio,
  mes: fila.mes,
  desde: fila.desde,
  hasta: fila.hasta,
  estado: fila.estado,
  vecesReabierto: fila.vecesReabierto,
  definitivoPor: fila.definitivoPor,
  cerradoEn: fila.cerradoEn,
  cerradoPor: fila.cerradoPor,
  motivoDeCierre: fila.motivoDeCierre,
});

/** La tabla tiene seguridad por empresa (RLS): solo se ven y se escriben los períodos de la empresa activa. */
export class PeriodosDelCierreDrizzle implements PeriodosDelCierre {
  async asegurarMeses(claves: readonly ClaveDePeriodo[]): Promise<void> {
    if (claves.length === 0) return;
    const empresaId = contextoEnCurso().empresaId;
    const valores = claves.map((clave) => ({ empresaId, ...clave, ...fechasDeClave(clave) }));
    await transaccionEnCurso().insert(periodos).values(valores).onConflictDoNothing();
  }

  async bloquear(clave: ClaveDePeriodo): Promise<PeriodoBloqueado | null> {
    const [fila] = await transaccionEnCurso().select().from(periodos).where(deLaClave(clave)).for('update');
    return fila ? { periodo: aPeriodo(fila), constancia: aConstancia(fila) } : null;
  }

  async primerAbiertoAnterior({ ejercicio, mes }: ClaveDePeriodo): Promise<ClaveDePeriodo | null> {
    const [fila] = await transaccionEnCurso()
      .select({ ejercicio: periodos.ejercicio, mes: periodos.mes })
      .from(periodos)
      .where(and(eq(periodos.ejercicio, ejercicio), lt(periodos.mes, mes), eq(periodos.estado, 'abierto')))
      .orderBy(asc(periodos.mes))
      .limit(1);
    return fila ?? null;
  }

  async ultimoNoAbierto(): Promise<ClaveDePeriodo | null> {
    const [fila] = await transaccionEnCurso()
      .select({ ejercicio: periodos.ejercicio, mes: periodos.mes })
      .from(periodos)
      .where(ne(periodos.estado, 'abierto'))
      .orderBy(desc(periodos.ejercicio), desc(periodos.mes))
      .limit(1);
    return fila ?? null;
  }

  async marcarCerrado(clave: ClaveDePeriodo, datos: DatosDelCierre): Promise<void> {
    await transaccionEnCurso()
      .update(periodos)
      .set({
        estado: 'cerrado',
        cerradoEn: datos.ahora,
        cerradoPor: datos.usuarioId,
        revision: datos.revision,
        motivoDeCierre: datos.motivo,
      })
      .where(deLaClave(clave));
  }

  async marcarReabierto(clave: ClaveDePeriodo): Promise<void> {
    await transaccionEnCurso()
      .update(periodos)
      .set({
        estado: 'abierto',
        cerradoEn: null,
        cerradoPor: null,
        revision: null,
        motivoDeCierre: null,
        vecesReabierto: sql`${periodos.vecesReabierto} + 1`,
      })
      .where(deLaClave(clave));
  }

  async marcarDefinitivo(clave: ClaveDePeriodo, impresionId: string): Promise<void> {
    await transaccionEnCurso()
      .update(periodos)
      .set({ estado: 'definitivo', definitivoPor: 'impresion', impresionId })
      .where(and(deLaClave(clave), eq(periodos.estado, 'cerrado')));
  }

  async listar(): Promise<PeriodoListado[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(periodos)
      .orderBy(asc(periodos.ejercicio), asc(periodos.mes));
    return filas.map(aListado);
  }
}
