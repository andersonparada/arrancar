import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CondicionParaAvisosDeContrato } from '../../dominio/avisos-de-contrato.js';
import type { EstadoDelFiniquito } from '../../dominio/finiquito-pendiente.js';
import type { TipoDePago } from '../../dominio/datos-de-puesto.js';
import type {
  PersonaDeContingencia,
  RelacionDeContingencia,
} from '../../aplicacion/reportes/contingencia/hechos-de-contingencia.js';
import { condiciones } from './condiciones.tablas.js';
import { derivadosDeRelaciones } from './derivados-de-relaciones.drizzle.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

type FilaDePersona = {
  id: string;
  nombre: string;
  es_madre: boolean;
  datos_incompletos: boolean;
  afiliado_igss: boolean;
  numero_de_afiliacion: string | null;
};

type FilaDeEstado = {
  id: string;
  tipo_de_pago: TipoDePago | null;
  ultima_novedad: string | null;
  finiquito: EstadoDelFiniquito;
};

/**
 * Un finiquito vigente de una planilla de la relación `rl`, aprobada hasta el corte, que cumple la condición sobre su recibo
 * `f`. La aprobación cuenta con la fecha de Guatemala, como en el resto de los reportes.
 */
const finiquitoAprobado = (corte: string, condicion: SQL) => sql`exists (
  select 1 from planilla.recibos f join planilla.planillas fp on fp.id = f.planilla_id
  where f.relacion_id = rl.id and f.vigente and f.tipo_de_planilla = 'finiquito' and fp.estado in ('aprobada', 'pagada')
    and (fp.aprobada_en at time zone 'America/Guatemala')::date <= ${corte}::date
    and ${condicion})`;

/** Sin pago que hacer, o con un pago vigente fechado hasta el corte. */
const pagadoAlCorte = (corte: string) => sql`(f.estado_de_pago = 'sin_pago' or exists (
  select 1 from planilla.pagos_de_recibos pr join planilla.pagos g on g.id = pr.pago_id and g.estado = 'vigente'
  where pr.recibo_id = f.id and pr.vigente and g.fecha <= ${corte}::date))`;

/** La condición vigente al corte, la última novedad hasta el corte y el estado del finiquito de cada relación a esa fecha. */
async function estadosDeRelaciones(corte: string): Promise<Map<string, FilaDeEstado>> {
  const respuesta = await transaccionEnCurso().execute<FilaDeEstado>(sql`
    select rl.id,
      (select c.tipo_de_pago from planilla.condiciones c
        where c.relacion_id = rl.id and c.vigente_desde <= ${corte}::date order by c.vigente_desde desc limit 1) as tipo_de_pago,
      (select max(n.fecha)::text from planilla.novedades n
        where n.trabajador_id = rl.trabajador_id and n.estado = 'vigente' and n.fecha <= ${corte}::date) as ultima_novedad,
      case when ${finiquitoAprobado(corte, pagadoAlCorte(corte))} then 'liquidado'
        when ${finiquitoAprobado(corte, sql`true`)} then 'aprobado_sin_pagar' else 'sin_finiquito' end as finiquito
    from planilla.relaciones_laborales rl`);
  return new Map(respuesta.rows.map((fila) => [fila.id, fila]));
}

/**
 * Cada relación como estaba al corte: la que empieza después no existe todavía y la que termina después del corte seguía
 * vigente (sin fecha ni causa de fin).
 */
const alCorte = <T extends { fechaDeInicio: string; fechaDeFin: string | null }>(filas: T[], corte: string): T[] =>
  filas
    .filter((fila) => fila.fechaDeInicio <= corte)
    .map((fila) =>
      fila.fechaDeFin !== null && fila.fechaDeFin > corte ? { ...fila, fechaDeFin: null, causaDeFin: null } : fila,
    );

/** La relación con lo que no sale de su fila: cómo se le paga, su última novedad y el estado de su finiquito al corte. */
const conSuEstado = <T extends { id: string }>(fila: T, estados: Map<string, FilaDeEstado>) => ({
  ...fila,
  tipoDePago: estados.get(fila.id)?.tipo_de_pago ?? null,
  ultimaNovedad: estados.get(fila.id)?.ultima_novedad ?? null,
  finiquito: estados.get(fila.id)?.finiquito ?? 'sin_finiquito',
});

async function relacionesPorPersona(corte: string): Promise<Map<string, RelacionDeContingencia[]>> {
  const todas = await transaccionEnCurso().select().from(relacionesLaborales);
  const derivados = await derivadosDeRelaciones(todas);
  const estados = await estadosDeRelaciones(corte);
  const existentes = alCorte(
    todas.map((fila, indice) => ({ ...fila, ...derivados[indice]! })),
    corte,
  );
  const porPersona = new Map<string, RelacionDeContingencia[]>();
  for (const fila of existentes) {
    const relacion: RelacionDeContingencia = conSuEstado(fila, estados);
    porPersona.set(fila.trabajadorId, [...(porPersona.get(fila.trabajadorId) ?? []), relacion]);
  }
  for (const lista of porPersona.values()) lista.sort((a, b) => b.fechaDeInicio.localeCompare(a.fechaDeInicio));
  return porPersona;
}

/** Las condiciones que ya regían al corte. */
async function condicionesPorRelacion(corte: string): Promise<Map<string, CondicionParaAvisosDeContrato[]>> {
  const filas = await transaccionEnCurso().select().from(condiciones);
  const porRelacion = new Map<string, CondicionParaAvisosDeContrato[]>();
  for (const fila of filas.filter(({ vigenteDesde }) => vigenteDesde <= corte)) {
    porRelacion.set(fila.relacionId, [...(porRelacion.get(fila.relacionId) ?? []), fila]);
  }
  return porRelacion;
}

/**
 * Las personas con sus relaciones y condiciones, tal como las lee la ficha, y el estado del finiquito de cada relación al
 * corte: **liquidado** es un finiquito vigente de una planilla aprobada con su pago vigente fechado hasta el corte, o sin
 * pago que hacer; aprobado y sin pagar, o en borrador o calculado, no lo es. La base limita a lo que el usuario ve.
 */
export async function personasParaContingencia(corte: string): Promise<PersonaDeContingencia[]> {
  const respuesta = await transaccionEnCurso().execute<FilaDePersona>(sql`
    select t.id, te.nombre_mostrar as nombre, t.es_madre, t.datos_incompletos, t.afiliado_igss, t.numero_de_afiliacion
    from planilla.trabajadores t join terceros.terceros te on te.id = t.tercero_id
    where exists (select 1 from planilla.relaciones_laborales rl where rl.trabajador_id = t.id)
    order by te.nombre_mostrar`);
  const relaciones = await relacionesPorPersona(corte);
  const todasLasCondiciones = await condicionesPorRelacion(corte);
  return respuesta.rows.map((fila) => {
    const propias = relaciones.get(fila.id) ?? [];
    return {
      id: fila.id,
      nombre: fila.nombre,
      esMadre: fila.es_madre,
      datosIncompletos: fila.datos_incompletos,
      afiliadoIgss: fila.afiliado_igss,
      numeroDeAfiliacion: fila.numero_de_afiliacion,
      relaciones: propias,
      condiciones: propias.flatMap(({ id }) => todasLasCondiciones.get(id) ?? []),
    };
  });
}
