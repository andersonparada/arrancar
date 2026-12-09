import { and, eq, ne, gte, lte } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CalendarioParaPreguntas } from '../../aplicacion/puertos/puertos-de-estado-de-la-fecha.js';
import type { CalendarioContable } from '../../aplicacion/puertos/puertos-de-hechos.js';
import { MES_DE_CIERRE, type ClaveDePeriodo, type EstadoDePeriodo } from '../../dominio/periodo.js';
import { primerDiaAbiertoDesde } from '../../dominio/primer-dia-abierto.js';
import { periodos } from './periodos.tablas.js';

const dosCifras = (numero: number) => String(numero).padStart(2, '0');

/** La tabla tiene seguridad por empresa (RLS): solo se ven los períodos de la empresa activa. */
export class CalendarioContableDrizzle implements CalendarioContable, CalendarioParaPreguntas {
  async primerDiaAbierto(fecha: string): Promise<string> {
    const cerrados = await transaccionEnCurso()
      .select({ ejercicio: periodos.ejercicio, mes: periodos.mes })
      .from(periodos)
      .where(
        and(
          ne(periodos.estado, 'abierto'),
          gte(periodos.ejercicio, Number(fecha.slice(0, 4))),
          lte(periodos.mes, MES_DE_CIERRE - 1),
        ),
      );
    return primerDiaAbiertoDesde(fecha, new Set(cerrados.map((p) => `${p.ejercicio}-${dosCifras(p.mes)}`)));
  }

  async estadoDelMes({ ejercicio, mes }: ClaveDePeriodo): Promise<EstadoDePeriodo | null> {
    const [fila] = await transaccionEnCurso()
      .select({ estado: periodos.estado })
      .from(periodos)
      .where(and(eq(periodos.ejercicio, ejercicio), eq(periodos.mes, mes)));
    return fila?.estado ?? null;
  }

  async ejerciciosCerrados(): Promise<Set<number>> {
    const filas = await transaccionEnCurso()
      .select({ ejercicio: periodos.ejercicio })
      .from(periodos)
      .where(and(eq(periodos.mes, MES_DE_CIERRE), ne(periodos.estado, 'abierto')));
    return new Set(filas.map((fila) => fila.ejercicio));
  }
}
