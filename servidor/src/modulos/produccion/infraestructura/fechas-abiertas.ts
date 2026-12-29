import { eq, max } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cierres } from '../../inventarios/infraestructura/persistencia/cierres.tablas.js';
import type { FechasAbiertas } from '../aplicacion/puertos/fechas-abiertas.js';

/** El primer día del mes siguiente a un período (`AAAA-MM-01`). */
function primerDiaDelMesSiguiente(periodo: string): string {
  const [anio = 0, mes = 1] = periodo.split('-').map(Number);
  return new Date(Date.UTC(anio, mes, 1)).toISOString().slice(0, 10);
}

/** El primer día abierto según Contabilidad (por el mediador) y según los meses cerrados de Inventarios. */
export class FechasAbiertasDeProduccion implements FechasAbiertas {
  private readonly periodos = new PeriodosContablesEnMediador();

  async primerDiaAbierto(operador: Operador, fecha: string): Promise<string | null> {
    const contable = await this.periodos.estadoDe(operador, fecha);
    const candidatos = [contable.abierta ? null : contable.primerDiaAbierto, await this.deInventarios(fecha)].filter(
      (dia): dia is string => dia !== null,
    );
    return candidatos.length === 0 ? null : candidatos.reduce((mayor, dia) => (dia > mayor ? dia : mayor));
  }

  private async deInventarios(fecha: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ ultimo: max(cierres.periodo) })
      .from(cierres)
      .where(eq(cierres.estado, 'cerrado'));
    if (!fila?.ultimo || `${fecha.slice(0, 7)}-01` > fila.ultimo) return null;
    return primerDiaDelMesSiguiente(fila.ultimo);
  }
}
