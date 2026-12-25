import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultaDelTrabajo, LecturasDelReparto } from '../../aplicacion/puertos/puertos-del-reparto.js';
import type { ClaseDeNovedad } from '../../dominio/datos-de-novedad.js';
import type { DestinoDeLabor, FormaDePagoDeLabor } from '../../dominio/datos-de-labor.js';
import type { TrabajoDeLaPersona } from '../../dominio/reparto/tipos.js';

type FilaDeRenglon = {
  trabajador_id: string;
  asistencia_id: string;
  renglon_id: string;
  novedad_id: string | null;
  forma: FormaDePagoDeLabor;
  parte: string;
  cuenta: string;
  con_sueldo: boolean;
  tarjeta_id: string;
  orden: number;
  fecha: string;
  localidad_id: string;
  destino_de_la_labor: DestinoDeLabor | null;
  en_siembra: boolean;
};

type Trabajos = Map<string, TrabajoDeLaPersona>;

const diezmilesimas = (texto: string): number => Math.round(Number(texto) * 10_000);

const lista = (ids: readonly string[]) => sql`${`{${ids.join(',')}}`}::uuid[]`;

function de(trabajos: Trabajos, trabajadorId: string): TrabajoDeLaPersona {
  const trabajo = trabajos.get(trabajadorId) ?? { renglones: [], novedades: [], anteriores: [] };
  trabajos.set(trabajadorId, trabajo);
  return trabajo;
}

async function agregarRenglones(trabajos: Trabajos, consulta: ConsultaDelTrabajo): Promise<void> {
  const { trabajadorIds, desde, hasta, novedadIds } = consulta;
  const { rows } = await transaccionEnCurso().execute<FilaDeRenglon>(sql`
    select *, fecha::text as fecha from planilla.trabajo_para_repartir(
      ${lista(trabajadorIds)}, ${desde}::date, ${hasta}::date, ${lista(novedadIds)})`);
  for (const fila of rows) {
    de(trabajos, fila.trabajador_id).renglones.push({
      asistenciaId: fila.asistencia_id,
      renglonId: fila.renglon_id,
      novedadId: fila.novedad_id,
      forma: fila.forma,
      parte: diezmilesimas(fila.parte),
      cuentaDelDia: diezmilesimas(fila.cuenta),
      conSueldo: fila.con_sueldo,
      tarjeta: {
        tarjetaId: fila.tarjeta_id,
        fecha: fila.fecha,
        orden: fila.orden,
        localidadId: fila.localidad_id,
        destinoDeLaLabor: fila.destino_de_la_labor,
        enSiembra: fila.en_siembra,
      },
    });
  }
}

async function agregarNovedades(trabajos: Trabajos, { novedadIds }: ConsultaDelTrabajo): Promise<void> {
  if (novedadIds.length === 0) return;
  const { rows } = await transaccionEnCurso().execute<{
    id: string;
    trabajador_id: string;
    fecha: string;
    clase: ClaseDeNovedad;
    asistencia_del_dia_id: string | null;
    documento_de_origen_id: string | null;
  }>(sql`
    select id, trabajador_id, fecha::text as fecha, clase, asistencia_del_dia_id, documento_de_origen_id
      from planilla.novedades where id = any (${lista(novedadIds)})`);
  for (const { id, trabajador_id, fecha, clase, asistencia_del_dia_id, documento_de_origen_id } of rows) {
    const origen = { asistenciaId: asistencia_del_dia_id, documentoDeOrigenId: documento_de_origen_id };
    de(trabajos, trabajador_id).novedades.push({ id, fecha, clase, ...origen });
  }
}

/** Lo que las planillas aprobadas ya repartieron del salario de esas fechas. */
async function agregarAnteriores(trabajos: Trabajos, consulta: ConsultaDelTrabajo): Promise<void> {
  const { planillaId, trabajadorIds, desde, hasta } = consulta;
  const { rows } = await transaccionEnCurso().execute<{
    trabajador_id: string;
    fecha: string;
    tarjeta_id: string | null;
    monto: string;
  }>(sql`
    select r.trabajador_id, coalesce(l.fecha, n.fecha)::text as fecha, rp.tarjeta_id, sum(rp.monto)::text as monto
      from planilla.repartos_de_linea rp
      join planilla.lineas_de_recibo l on l.id = rp.linea_id
      join planilla.recibos r on r.id = l.recibo_id and r.vigente
      join planilla.planillas p on p.id = r.planilla_id and p.estado in ('aprobada', 'pagada')
      left join planilla.novedades n on n.id = l.novedad_id
     where r.trabajador_id = any (${lista(trabajadorIds)}) and p.id <> ${planillaId}::uuid
       and l.naturaleza in ('salario_ordinario', 'salario_extraordinario')
       and coalesce(l.fecha, n.fecha) between ${desde}::date and ${hasta}::date
     group by 1, 2, 3`);
  for (const { trabajador_id, fecha, tarjeta_id, monto } of rows) {
    de(trabajos, trabajador_id).anteriores.push({ fecha, tarjetaId: tarjeta_id, monto: aCentavos(monto) });
  }
}

/** Lee lo que cada persona trabajó en los días de cuadrilla, con lo que la base deja ver. */
export class LecturasDelRepartoDrizzle implements LecturasDelReparto {
  async trabajoDe(consulta: ConsultaDelTrabajo): Promise<Map<string, TrabajoDeLaPersona>> {
    const trabajos: Trabajos = new Map();
    await agregarRenglones(trabajos, consulta);
    if (trabajos.size === 0) return trabajos;
    await agregarNovedades(trabajos, consulta);
    await agregarAnteriores(trabajos, consulta);
    return trabajos;
  }
}
