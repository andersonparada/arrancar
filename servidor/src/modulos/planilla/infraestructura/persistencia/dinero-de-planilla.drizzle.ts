import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { HechoDeDinero, PagoPendiente } from '../../../core/contratos/presupuestos-dinero.contratos.js';

type Fila = Record<string, string>;

const filasDe = async (consulta: ReturnType<typeof sql>): Promise<Fila[]> =>
  (await transaccionEnCurso().execute<Fila>(consulta)).rows;

/** El día 20 del mes siguiente: las cuotas del IGSS y el ISR retenido. */
function elMesSiguiente(mes: string): string {
  const [anio = 0, numero = 1] = mes.split('-').map(Number);
  return new Date(Date.UTC(anio, numero, 20)).toISOString().slice(0, 10);
}

const pago = (concepto: string, fecha: string, monto: string): PagoPendiente => ({
  sentido: 'sale',
  concepto,
  fecha,
  centavos: aCentavos(monto),
});

/** El neto de los recibos aprobados que no se han pagado. */
async function sueldosPendientes(): Promise<PagoPendiente[]> {
  const filas = await filasDe(sql`
    select p.fecha_de_pago::text as fecha, sum(r.neto)::text as monto
      from planilla.recibos r join planilla.planillas p on p.id = r.planilla_id
     where p.estado = 'aprobada' and r.estado_de_pago = 'pendiente' and r.neto > 0
     group by p.fecha_de_pago`);
  return filas.map(({ fecha, monto }) => pago('Sueldos por pagar', fecha!, monto!));
}

/** Las cuotas de cada mes aprobado que no tiene boleta pagada: laboral, patronal, IRTRA e INTECAP. */
async function cuotasPendientes(): Promise<PagoPendiente[]> {
  const filas = await filasDe(sql`
    select m.mes::text as mes, (r.laboral + r.patronal + r.irtra + r.intecap)::text as monto
      from (select distinct mes_de_seguridad_social as mes from planilla.planillas
             where estado in ('aprobada', 'pagada')) m
     cross join lateral planilla.resumen_para_declarar(m.mes) r
     where not exists (select 1 from planilla.declaraciones_de_igss d where d.mes = m.mes and d.estado = 'pagada')`);
  return filas.filter(({ monto }) => aCentavos(monto!) > 0).map((f) => pago('IGSS', elMesSiguiente(f.mes!), f.monto!));
}

/** El ISR retenido de cada mes que no tiene pago vigente. */
async function isrPendiente(): Promise<PagoPendiente[]> {
  const filas = await filasDe(sql`
    select m.mes::text as mes, planilla.isr_retenido_del_mes(m.mes, 'devengo')::text as monto
      from (select distinct date_trunc('month', fecha_de_devengo)::date as mes from planilla.planillas
             where estado in ('aprobada', 'pagada')) m
     where not exists (select 1 from planilla.pagos_de_isr_retenido i where i.mes = m.mes and i.estado = 'vigente')`);
  return filas
    .filter(({ monto }) => aCentavos(monto!) > 0)
    .map((f) => pago('ISR retenido a trabajadores', elMesSiguiente(f.mes!), f.monto!));
}

export async function pagosDePlanilla(): Promise<PagoPendiente[]> {
  return [...(await sueldosPendientes()), ...(await cuotasPendientes()), ...(await isrPendiente())];
}

/**
 * Lo devengado y la cuota patronal de las planillas aprobadas: consumen lo previsto de los rubros de la planilla. Las
 * prestaciones no.
 */
export async function planillasAprobadas(desde: string): Promise<HechoDeDinero[]> {
  const filas = await filasDe(sql`
    select to_char(fecha_de_devengo, 'YYYY-MM-01') as mes, sum(total_devengado)::text as monto,
           coalesce(sum(total_aportes), 0)::text as patronal
      from planilla.planillas
     where estado in ('aprobada', 'pagada') and tipo in ('ordinaria', 'complementaria') and fecha_de_devengo >= ${desde}::date
     group by 1`);
  return filas.map(({ mes, monto, patronal }) => {
    const centavos = aCentavos(monto!);
    return {
      clase: 'planilla',
      mes: mes!,
      baseCentavos: centavos,
      ivaCentavos: 0,
      totalCentavos: centavos,
      consumeCentavos: centavos,
      patronalCentavos: aCentavos(patronal!),
      exportacionCentavos: 0,
    };
  });
}
