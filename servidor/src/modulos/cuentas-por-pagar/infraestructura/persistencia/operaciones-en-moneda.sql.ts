import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { OperacionConTipoPorRevisar } from '../../../core/contratos/multimoneda.contratos.js';
import type { RangoDeLaPregunta } from '../../aplicacion/puertos/puertos-de-partidas-en-moneda.js';
import { diaAnteriorDe } from '../../dominio/partida-en-moneda.js';

type Fila = Record<string, string | null>;

interface Origen {
  recurso: string;
  /** La pantalla del registro; `{id}` se cambia por el `ruta_id` de la fila. */
  ruta: string;
}

const DE_DOCUMENTO: Origen = { recurso: 'cuentas-por-pagar.documentos', ruta: '/cuentas-por-pagar/documentos/{id}' };
const DE_PAGO: Origen = { recurso: 'cuentas-por-pagar.pagos', ruta: '/cuentas-por-pagar/pagos/{id}' };

/** Una operación: la moneda, la fecha y el tipo con que se guardó; sin tipo publicado la fecha del tipo es la de la operación. */
async function leer(consulta: SQL, origen: Origen): Promise<OperacionConTipoPorRevisar[]> {
  const { rows } = await transaccionEnCurso().execute(consulta);
  return (rows as Fila[]).map((fila) => ({
    modulo: 'cuentas-por-pagar',
    recurso: origen.recurso,
    registroId: String(fila.id),
    descripcion: String(fila.descripcion),
    ruta: origen.ruta.replace('{id}', String(fila.ruta_id)),
    moneda: String(fila.moneda),
    fecha: String(fila.fecha),
    fechaDelTipoDeCambio: String(fila.fecha_del_tipo),
    tipoDeCambio: String(fila.tipo_de_cambio),
    montoEnMonedaCentavos: aCentavos(String(fila.monto)),
    montoEnQuetzalesCentavos: aCentavos(String(fila.en_quetzales)),
  }));
}

/** Los saldos iniciales extranjeros: su tipo es el de la fecha de corte (el día anterior al inicio) y se guardó al cargarlos. */
function saldosIniciales({
  empresaId,
  desde,
  hasta,
  fechaDeInicio,
}: RangoDeLaPregunta): Promise<OperacionConTipoPorRevisar[]> {
  const corte = fechaDeInicio ? diaAnteriorDe(fechaDeInicio) : null;
  if (!corte || corte < desde || corte > hasta) return Promise.resolve([]);
  return leer(
    sql`select d.id::text as id, d.id::text as ruta_id, d.moneda, ${corte}::text as fecha,
           coalesce(d.fecha_del_tipo_de_cambio, ${corte}::date)::text as fecha_del_tipo, d.tipo_de_cambio::text as tipo_de_cambio,
           d.total::text as monto, d.total_en_quetzales::text as en_quetzales,
           'Saldo inicial ' || d.numero || ' · ' || t.nombre_mostrar as descripcion
      from cuentas_por_pagar.documentos d
      join terceros.proveedores p on p.id = d.proveedor_id
      join terceros.terceros t on t.id = p.tercero_id
     where d.empresa_id = ${empresaId}::uuid and d.origen = 'saldo_inicial' and d.moneda <> 'GTQ' and d.estado <> 'anulado'
     order by d.numero`,
    DE_DOCUMENTO,
  );
}

/**
 * Los pagos vigentes cuyo tipo es el oficial del día: los de la moneda de los cargos y los cruzados sin tipo acordado (su tipo
 * es el de referencia, y es ahí donde se confirma el tipo anterior). Los cruzados con tipo acordado y los de nota ligada no
 * entran: su tipo es el pactado o el de la nota.
 */
function pagos({ empresaId, desde, hasta }: RangoDeLaPregunta): Promise<OperacionConTipoPorRevisar[]> {
  return leer(
    sql`select p.id::text as id, p.id::text as ruta_id, p.moneda_de_los_cargos as moneda, p.fecha::text as fecha, p.fecha::text as fecha_del_tipo,
           p.tipo_de_cambio::text as tipo_de_cambio, p.monto::text as monto, p.monto_en_quetzales::text as en_quetzales,
           'Pago n.º ' || p.numero || ' · ' || t.nombre_mostrar as descripcion
      from cuentas_por_pagar.pagos p
      join terceros.proveedores v on v.id = p.proveedor_id
      join terceros.terceros t on t.id = v.tercero_id
     where p.empresa_id = ${empresaId}::uuid and p.estado = 'vigente' and p.moneda_de_los_cargos <> 'GTQ'
       and (p.moneda = p.moneda_de_los_cargos or p.tipo_de_cambio = p.tipo_de_referencia) and p.forma not in ('cuenta_de_apertura', 'nota_ligada')
       and p.fecha between ${desde}::date and ${hasta}::date
     order by p.fecha, p.numero`,
    DE_PAGO,
  );
}

/** Las aplicaciones de notas en moneda extranjera (usan el tipo de su fecha). */
function aplicacionesDeNotas({ empresaId, desde, hasta }: RangoDeLaPregunta): Promise<OperacionConTipoPorRevisar[]> {
  return leer(
    sql`select a.id::text as id, a.cargo_id::text as ruta_id, a.moneda, a.fecha::text as fecha, a.fecha::text as fecha_del_tipo,
           a.tipo_de_cambio::text as tipo_de_cambio, a.monto::text as monto, a.monto_en_quetzales::text as en_quetzales,
           'Aplicación de la nota ' || n.numero || ' al documento ' || c.numero as descripcion
      from cuentas_por_pagar.aplicaciones_de_notas a
      join cuentas_por_pagar.documentos n on n.id = a.nota_id
      join cuentas_por_pagar.documentos c on c.id = a.cargo_id
     where a.empresa_id = ${empresaId}::uuid and a.moneda <> 'GTQ' and a.fecha between ${desde}::date and ${hasta}::date
     order by a.fecha, a.id`,
    DE_DOCUMENTO,
  );
}

/** Los ajustes de saldo vigentes en moneda extranjera; no los que nacen de un pago, que heredan su tipo (acordado o de la nota). */
function ajustes({ empresaId, desde, hasta }: RangoDeLaPregunta): Promise<OperacionConTipoPorRevisar[]> {
  return leer(
    sql`select a.id::text as id, a.documento_id::text as ruta_id, a.moneda, a.fecha::text as fecha, a.fecha::text as fecha_del_tipo,
           a.tipo_de_cambio::text as tipo_de_cambio, a.monto::text as monto, a.monto_en_quetzales::text as en_quetzales,
           'Ajuste de saldo del documento ' || d.numero as descripcion
      from cuentas_por_pagar.ajustes_de_saldo a
      join cuentas_por_pagar.documentos d on d.id = a.documento_id
     where a.empresa_id = ${empresaId}::uuid and a.estado = 'vigente' and a.moneda <> 'GTQ' and a.pago_id is null
       and a.fecha between ${desde}::date and ${hasta}::date
     order by a.fecha, a.id`,
    DE_DOCUMENTO,
  );
}

/** Las operaciones propias en moneda extranjera del rango, con el tipo con que se guardaron. */
export async function operacionesEnMoneda(rango: RangoDeLaPregunta): Promise<OperacionConTipoPorRevisar[]> {
  return [
    ...(await saldosIniciales(rango)),
    ...(await pagos(rango)),
    ...(await aplicacionesDeNotas(rango)),
    ...(await ajustes(rango)),
  ];
}
