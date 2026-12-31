import { sql } from 'drizzle-orm';
import { momentoDeRegistro } from '../../../core/base-datos/momento-de-registro.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DineroDirecto } from '../../../core/contratos/presupuestos-dinero.contratos.js';

type Fila = {
  id: string;
  registradoEn: string;
  mes: string;
  monto: string;
  conceptoId: string;
  entra: boolean;
  cobro: boolean;
  interes: boolean;
};

/** Suelto y vigente: ni de otro módulo, ni de una transferencia o la apertura, ni anulado, revertido o inverso. */
const SUELTO = sql`m.modulo_de_origen is null and m.transferencia_id is null and not m.saldo_inicial
  and m.parte_de_apertura is null and m.anulado_en is null and m.revertido_en is null and m.revierte_a_id is null`;

/**
 * Los cheques y notas que la persona registró sin documento de otro módulo, por concepto. No van los conceptos del
 * sistema (pagos a proveedor, cobros, planilla: ya se cuentan por su documento) ni los que llevan factura.
 */
export async function movimientosSueltos(desde: string): Promise<DineroDirecto[]> {
  const momento = momentoDeRegistro(sql`m.creado_en`);
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`
    select m.id::text || ':' || c.id::text as id, ${momento} as "registradoEn",
           to_char(m.fecha, 'YYYY-MM-01') as mes, coalesce(d.monto_en_quetzales, m.monto_en_quetzales)::text as monto,
           c.id::text as "conceptoId", m.tipo = 'credito' as entra,
           c.actividad_de_flujo = 'operacion' and c.grupo_de_flujo is not distinct from 'Cobros a clientes' as cobro,
           c.pide_datos_de_intereses or c.es_cargo_bancario as interes
      from bancos.movimientos m
      left join bancos.desglose_de_movimientos d on d.movimiento_id = m.id
      join bancos.conceptos c on c.id = coalesce(d.concepto_id, m.concepto_id)
     where ${SUELTO} and c.clave_de_sistema is null and not c.admite_factura and m.fecha >= ${desde}::date`);
  return rows.map(aDirecto);
}

function aDirecto({ id, registradoEn, mes, monto, conceptoId, entra, cobro, interes }: Fila): DineroDirecto {
  const base = { id, registradoEn, mes, centavos: aCentavos(monto), conceptoBancarioId: conceptoId };
  if (!entra) return { ...base, clase: 'pago_bancario' };
  return { ...base, clase: 'cobro_bancario', esCobroDeClientes: cobro, esInteresOCargo: interes };
}
