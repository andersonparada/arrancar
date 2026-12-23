/**
 * La comprobación de §CT-INV-b.6 contra la base: el saldo contable de cada tipo de inventario es el valor del kardex por
 * tipo en cada fecha con movimientos.
 */
import { expect } from 'vitest';
import { comoPropietario } from './consultas-de-propietario.js';

const KARDEX = `
  select tipo_de_inventario as tipo, sum(round(saldo_valor * 100))::bigint::text as centavos
    from (select distinct on (articulo_id) tipo_de_inventario, saldo_valor from inventarios.movimientos
           where empresa_id = $1 and vigente and fecha <= $2::date
           order by articulo_id, fecha desc, orden_del_dia desc, secuencia desc) ultimo
   group by tipo_de_inventario`;

const MAYOR = `
  select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::bigint::text as centavos
    from contabilidad.lineas_de_partida l
    join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
   where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.fecha <= $2::date`;

/** `cuentas`: la cuenta de inventario de cada tipo; con `desde`, solo las fechas de corte a partir de ese día. */
export async function exigirCuadrePorTipo(
  empresaId: string,
  cuentas: Record<string, string>,
  desde = '1900-01-01',
): Promise<void> {
  const fechas = await comoPropietario<{ fecha: string }>(
    `select distinct fecha::text as fecha from inventarios.movimientos where empresa_id = $1 and fecha >= $2::date
      order by 1`,
    [empresaId, desde],
  );
  for (const { fecha } of fechas) {
    const kardex = await comoPropietario<{ tipo: string; centavos: string }>(KARDEX, [empresaId, fecha]);
    for (const [tipo, cuentaId] of Object.entries(cuentas)) {
      const [mayor] = await comoPropietario<{ centavos: string }>(MAYOR, [cuentaId, fecha]);
      const real = kardex.find((fila) => fila.tipo === tipo)?.centavos ?? '0';
      expect(Number(mayor!.centavos), `${tipo} al ${fecha}`).toBe(Number(real));
    }
  }
}
