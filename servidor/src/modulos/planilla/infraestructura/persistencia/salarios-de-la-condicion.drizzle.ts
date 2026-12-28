import { and, eq, gte, isNull, lte, ne, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { Periodo } from '../../dominio/periodos-de-planilla.js';
import type { SalarioDeLaCondicion } from '../../dominio/vacaciones/reglas-del-goce.js';
import { conceptosDeCondicion } from './conceptos-de-condicion.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { conSuRelacion } from './condiciones-de-la-fecha.sql.js';
import { condiciones } from './condiciones.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

/** Lo mismo que `bajaConElGoce`, en la consulta. */
const bajaConElGoce = or(
  eq(conceptos.naturaleza, 'salario_ordinario'),
  and(eq(conceptos.naturaleza, 'bonificacion_voluntaria'), ne(conceptos.formaDeCalculo, 'porcentaje')),
);

const rigeEnElRango = (trabajadorId: string, { desde, hasta }: Periodo) =>
  and(
    eq(relacionesLaborales.trabajadorId, trabajadorId),
    bajaConElGoce,
    lte(condiciones.vigenteDesde, hasta),
    or(isNull(condiciones.vigenteHasta), gte(condiciones.vigenteHasta, desde)),
    or(isNull(relacionesLaborales.fechaDeFin), gte(relacionesLaborales.fechaDeFin, desde)),
  );

/** Los salarios y bonificaciones que bajan con un goce, de las condiciones de la persona que rigen en algún día del rango, con el calendario del grupo. */
export async function salariosDeLasCondiciones(trabajadorId: string, rango: Periodo): Promise<SalarioDeLaCondicion[]> {
  const filas = await transaccionEnCurso()
    .select({
      concepto: conceptos.nombre,
      formaDeCalculo: conceptos.formaDeCalculo,
      proporcional: conceptos.proporcional,
      cantidad: conceptosDeCondicion.cantidad,
      periodicidad: gruposDePago.periodicidad,
      fechaAncla: gruposDePago.fechaAncla,
      desde: condiciones.vigenteDesde,
      hasta: condiciones.vigenteHasta,
    })
    .from(condiciones)
    .innerJoin(relacionesLaborales, conSuRelacion)
    .innerJoin(conceptosDeCondicion, eq(conceptosDeCondicion.condicionId, condiciones.id))
    .innerJoin(conceptos, eq(conceptos.id, conceptosDeCondicion.conceptoId))
    .innerJoin(gruposDePago, eq(gruposDePago.id, condiciones.grupoDePagoId))
    .where(rigeEnElRango(trabajadorId, rango));
  return filas.map(({ cantidad, ...fila }) => ({ ...fila, conCantidad: cantidad !== null }));
}
