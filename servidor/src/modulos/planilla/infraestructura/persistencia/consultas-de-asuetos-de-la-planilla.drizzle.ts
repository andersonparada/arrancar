import { and, asc, eq, gt, sql } from 'drizzle-orm';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeAsuetosDeLaPlanilla } from '../../aplicacion/puertos/puertos-de-asuetos-de-la-planilla.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import { conceptos } from './conceptos.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { recibos } from './recibos.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';
import { conAsuetoPorCompletar } from './por-complementar.js';

export class ConsultasDeAsuetosDeLaPlanillaDrizzle implements ConsultasDeAsuetosDeLaPlanilla {
  async cambiaronDespuesDelCalculo(planillaId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ cambiaron: boolean }>(
      sql`select planilla.asuetos_despues_del_calculo(${planillaId}::uuid) as cambiaron`,
    );
    return rows[0]?.cambiaron === true;
  }

  porCompletar(planilla: PlanillaParaLeer): Promise<string[]> {
    return conAsuetoPorCompletar(planilla);
  }

  pagadosPorVenir(planillaId: string, hoy: string): Promise<{ fecha: string; persona: string }[]> {
    return transaccionEnCurso()
      .selectDistinct({
        fecha: sql<string>`${lineasDeRecibo.fechaDelAsueto}::text`,
        persona: terceros.nombreMostrar,
      })
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(and(eq(recibos.planillaId, planillaId), gt(lineasDeRecibo.fechaDelAsueto, hoy)))
      .orderBy(sql`1`, asc(terceros.nombreMostrar));
  }

  async conceptoParaElRecargo(): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: conceptos.nombre })
      .from(conceptos)
      .where(
        and(
          eq(conceptos.naturaleza, 'salario_extraordinario'),
          eq(conceptos.formaDeCalculo, 'monto_fijo'),
          eq(conceptos.activo, true),
        ),
      )
      .orderBy(asc(conceptos.nombre))
      .limit(1);
    return fila?.nombre ?? null;
  }
}
