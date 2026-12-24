import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CastigoDelPeriodo } from '../../dominio/reportes-de-cartera/castigos.js';
import type { Rango } from '../../dominio/reportes-de-cartera/rango.js';
import { regimenQueRige } from '../empresa-del-castigo.js';
import { etiquetaDelDocumento } from './etiqueta-del-documento.sql.js';
import { claseSegunTipo } from './clase-del-documento.sql.js';
import { diaDeGuatemala } from './saldos.sql.js';

/** Los hechos de una tabla (`h`) junto a su castigo (`k`), con fecha en el rango o anulados dentro de él. */
function hechos(tipo: 'castigo' | 'recuperacion', { desde, hasta, clienteId }: Filtro): SQL {
  const tabla = tipo === 'castigo' ? 'castigos' : 'recuperaciones';
  const union = tipo === 'castigo' ? 'k.id = h.id' : 'k.id = h.castigo_id';
  const baja = sql.raw(diaDeGuatemala('h.anulado_en'));
  return sql`
    select h.id, ${tipo} as tipo, concat_ws('/', k.numero, nullif(k.anio_de_numero, 0)) as numero, h.fecha::text as fecha, k.fecha::text as fecha_del_castigo,
      ${sql.raw(claseSegunTipo('d.tipo'))} as clase,
      ${sql.raw(etiquetaDelDocumento('d'))} as documento, k.causa, k.regimen_isr_de_la_empresa as regimen,
      h.monto::text as monto, h.motivo, case when h.id = k.id then k.respaldo end as respaldo,
      case when h.estado = 'anulado' then ${baja}::text end as baja,
      k.cliente_id as cliente_id, t.nombre_mostrar as cliente_nombre, t.nit
    from ${sql.raw(`cuentas_por_cobrar.${tabla}`)} h
    join cuentas_por_cobrar.castigos k on ${sql.raw(union)}
    join cuentas_por_cobrar.documentos d on d.id = k.cargo_id
    join terceros.clientes c on c.id = k.cliente_id
    join terceros.terceros t on t.id = c.tercero_id
    where h.fecha <= ${hasta}::date
      and (h.fecha >= ${desde}::date or (h.estado = 'anulado' and ${baja} between ${desde}::date and ${hasta}::date))
      ${clienteId ? sql`and k.cliente_id = ${clienteId}` : sql``}`;
}

type Filtro = Rango & { clienteId?: string | undefined };

interface Fila extends Record<string, unknown> {
  id: string;
  tipo: CastigoDelPeriodo['tipo'];
  numero: string;
  fecha: string;
  fecha_del_castigo: string;
  clase: CastigoDelPeriodo['clase'];
  documento: string;
  causa: string;
  regimen: string;
  monto: string;
  motivo: string;
  respaldo: string | null;
  baja: string | null;
  cliente_id: string;
  cliente_nombre: string;
  nit: string | null;
}

async function aCastigo(leida: Fila): Promise<CastigoDelPeriodo> {
  const { monto, regimen, baja, cliente_id, cliente_nombre, fecha_del_castigo, ...fila } = leida;
  return {
    ...fila,
    clienteId: cliente_id,
    clienteNombre: cliente_nombre,
    regimenIsr: await regimenQueRige(regimen, fecha_del_castigo),
    montoCentavos: aCentavos(monto),
    fechaDeAnulacion: baja,
  };
}

export async function castigosDelPeriodo(filtro: Filtro): Promise<CastigoDelPeriodo[]> {
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`
    ${hechos('castigo', filtro)} union all ${hechos('recuperacion', filtro)} order by fecha, numero, tipo`);
  const castigos: CastigoDelPeriodo[] = [];
  for (const fila of rows) castigos.push(await aCastigo(fila));
  return castigos;
}
