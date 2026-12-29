import type { TipoDePago } from '../../dominio/datos-de-puesto.js';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CondicionDelDia } from '../../aplicacion/puertos/puertos-de-dias.js';
import { conceptosDeCondicion } from './conceptos-de-condicion.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { conSuRelacion, vigenteEnLaFecha } from './condiciones-de-la-fecha.sql.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

/** El concepto por día de la condición, si tiene exactamente uno (como el reparto de PL-CU). */
const conceptoPorDia = sql<string | null>`(
  select case when count(*) = 1 then min(cc.concepto_id::text) end
    from ${conceptosDeCondicion} cc
    join ${conceptos} c on c.id = cc.concepto_id
   where cc.condicion_id = ${condiciones}.id
     and c.forma_de_calculo = 'por_dia' and c.naturaleza = 'salario_ordinario')`;

/** Lo que la condición fija para ese concepto por día, o el valor del concepto. */
const valorDelConceptoPorDia = sql<string | null>`(
  select case when count(*) = 1 then min(coalesce(cc.valor, c.valor))::text end
    from ${conceptosDeCondicion} cc
    join ${conceptos} c on c.id = cc.concepto_id
   where cc.condicion_id = ${condiciones}.id
     and c.forma_de_calculo = 'por_dia' and c.naturaleza = 'salario_ordinario')`;

const departamentoDelTrabajo = sql<string | null>`(
  select l.departamento_codigo from ${localidades} l where l.id = ${condiciones}.localidad_id)`;

/** Lo que hace falta para estimar el costo del día. */
const paraElEstimado = {
  actividad: condiciones.actividad,
  salarioBase: condiciones.salarioBase,
  unidadDelSalario: condiciones.unidadDelSalario,
  valorDelConceptoPorDia,
  departamentoCodigo: departamentoDelTrabajo,
};

const fechaAncla = sql<string>`(
  select g.fecha_ancla::text from ${gruposDePago} g where g.id = ${condiciones}.grupo_de_pago_id)`;

/** Quien cobra solo comisión se ve en el día como quien tiene sueldo (PL-COM). */
function comoSeVeEnElDia<T extends { trabajadorId: string; tipoDePago: TipoDePago }>(fila: T) {
  const { trabajadorId, tipoDePago, ...condicion } = fila;
  const visto = tipoDePago === 'comision' ? ('sueldo' as const) : tipoDePago;
  return [trabajadorId, { ...condicion, tipoDePago: visto }] as const;
}

/** Lo que rige a cada persona ese día, en una sola consulta. */
export async function condicionesDelDia(trabajadorIds: string[], fecha: string): Promise<Map<string, CondicionDelDia>> {
  if (trabajadorIds.length === 0) return new Map();
  const { localidadId, grupoDePagoId, tipoDePago, jornada, horasSemanales } = condiciones;
  const filas = await transaccionEnCurso()
    .select({
      trabajadorId: relacionesLaborales.trabajadorId,
      localidadId,
      grupoDePagoId,
      tipoDePago,
      jornada,
      horasSemanales,
      conceptoPorDiaId: conceptoPorDia,
      fechaAncla,
      esMadre: trabajadores.esMadre,
      ...paraElEstimado,
    })
    .from(condiciones)
    .innerJoin(relacionesLaborales, conSuRelacion)
    .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
    .where(and(inArray(relacionesLaborales.trabajadorId, trabajadorIds), vigenteEnLaFecha(fecha)));
  return new Map(filas.map(comoSeVeEnElDia));
}
