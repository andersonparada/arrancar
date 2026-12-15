import { and, eq, max } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cierres } from '../../inventarios/infraestructura/persistencia/cierres.tablas.js';
import type { FechasAbiertas } from '../aplicacion/puertos/asignaciones.js';

/** El primer día del mes siguiente a un período (`AAAA-MM-01`). */
function primerDiaDelMesSiguiente(periodo: string): string {
  const [anio = 0, mes = 1] = periodo.split('-').map(Number);
  const siguiente = new Date(Date.UTC(anio, mes, 1));
  return siguiente.toISOString().slice(0, 10);
}

/**
 * El primer día abierto según Contabilidad (por el mediador; sin ella, abierto) y según Inventarios (los meses cerrados
 * de `inventarios.cierres`, de los que Cultivos depende). Gana el más tardío.
 */
export class FechasAbiertasEnContabilidadEInventarios implements FechasAbiertas {
  private readonly periodos = new PeriodosContablesEnMediador();

  async primerDiaAbierto(operador: Operador, fecha: string): Promise<string | null> {
    const contable = await this.periodos.estadoDe(operador, fecha);
    const deContabilidad = contable.abierta ? null : contable.primerDiaAbierto;
    const deInventarios = await this.primerDiaAbiertoDeInventarios(fecha);
    const candidatos = [deContabilidad, deInventarios].filter((dia): dia is string => dia !== null);
    return candidatos.length === 0 ? null : candidatos.reduce((mayor, dia) => (dia > mayor ? dia : mayor));
  }

  /** Un mes está cerrado si es el último mes cerrado o uno anterior (los meses cerrados quedan congelados). */
  private async primerDiaAbiertoDeInventarios(fecha: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ ultimo: max(cierres.periodo) })
      .from(cierres)
      .where(and(eq(cierres.estado, 'cerrado')));
    if (!fila?.ultimo || `${fecha.slice(0, 7)}-01` > fila.ultimo) return null;
    return primerDiaDelMesSiguiente(fila.ultimo);
  }
}
