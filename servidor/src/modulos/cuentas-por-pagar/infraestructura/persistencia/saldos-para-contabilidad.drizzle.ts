import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeSaldosParaContabilidad,
  CorteParaContabilidad,
  SaldoDeProveedorParaContabilidad,
} from '../../aplicacion/puertos/puertos-de-saldos-para-contabilidad.js';
import { saldosAlCorte } from './saldos-al-corte.sql.js';

type Fila = Record<string, string | null>;

const aSaldo = (fila: Fila): SaldoDeProveedorParaContabilidad => ({
  proveedorId: String(fila.proveedor_id),
  terceroId: String(fila.tercero_id),
  categoriaId: fila.categoria_id ?? null,
  nombre: String(fila.nombre),
  netoCentavos: aCentavos(String(fila.neto)),
  retencionesPorPracticarCentavos: aCentavos(String(fila.retenciones)),
  retencionesDeSaldosPagadosCentavos: aCentavos(String(fila.retenciones_de_pagados)),
});

/**
 * El saldo de cada proveedor al corte con las mismas reglas de los reportes (`saldos-al-corte.sql.ts`): cargos menos
 * notas, ya con lo pagado y ajustado. Las retenciones por practicar son las de los saldos iniciales que aún tienen saldo
 * al corte. Con un corte anterior al inicio de la empresa, de lo emitido sin efecto todavía solo cuenta lo que ya se le
 * rebajó (la deuda la pone su partida). Las retenciones de los que ya están pagados se separan (no se cuentan: se avisan). Todo sale en **quetzales**: cada
 * documento se convierte con su tipo de cambio (`round(saldo × tipo, 2)`; en GTQ el tipo es 1), porque Contabilidad
 * asienta en quetzales (la apertura de un saldo inicial en dólares va al tipo del corte).
 */
export class SaldosParaContabilidadDrizzle implements ConsultasDeSaldosParaContabilidad {
  async porProveedor(corte: CorteParaContabilidad): Promise<SaldoDeProveedorParaContabilidad[]> {
    const { rows } = await transaccionEnCurso().execute(sql`
      with ${saldosAlCorte({ ...corte, conLosSinEfecto: true })}
      select s.proveedor_id::text as proveedor_id, p.tercero_id::text as tercero_id,
             p.categoria_id::text as categoria_id, t.nombre_mostrar as nombre,
             coalesce(sum(round(case when s.es_nota then -s.saldo else s.saldo end * s.tipo_de_cambio, 2)), 0)::text as neto,
             coalesce(sum(round(s.retenciones_por_practicar * s.tipo_de_cambio, 2)) filter (where s.origen = 'saldo_inicial' and s.saldo > 0), 0)::text as retenciones,
             coalesce(sum(round(s.retenciones_por_practicar * s.tipo_de_cambio, 2)) filter (where s.origen = 'saldo_inicial' and s.saldo <= 0), 0)::text as retenciones_de_pagados
        from saldos s
        join terceros.proveedores p on p.id = s.proveedor_id
        join terceros.terceros t on t.id = p.tercero_id
       group by s.proveedor_id, p.tercero_id, p.categoria_id, t.nombre_mostrar
       order by t.nombre_mostrar, s.proveedor_id`);
    return (rows as Fila[]).map(aSaldo);
  }
}
