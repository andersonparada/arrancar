import { and, asc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeAsuetosDeLaPlanilla } from '../../aplicacion/puertos/puertos-de-asuetos-de-la-planilla.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import { conceptos } from './conceptos.tablas.js';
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
