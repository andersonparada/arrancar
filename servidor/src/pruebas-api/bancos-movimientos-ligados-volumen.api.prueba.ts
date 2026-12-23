/**
 * QA-R: la lista de movimientos con 66,000 filas y 30,000 pagos que ligan notas. Con un parámetro por movimiento la
 * consulta de las ligas fallaba pasados los 65,535 (el protocolo de PostgreSQL cuenta los parámetros en 16 bits) y el
 * agrupado recorría todos los pagos por cada movimiento.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, consultar } from './soporte/escenario-de-documentos.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';

const MOVIMIENTOS = 66_000;
const PAGOS = 30_000;
const entorno = usarEntornoApi();
let e: EscenarioDePagos;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'bancosligasvolumen');
  const { proveedor } = await e.proveedorConCargo();
  const { empresaId } = e.mundo.escenario.cuenta;
  await consultar(
    `insert into bancos.movimientos (empresa_id, cuenta_bancaria_id, tipo, fecha, monto, monto_en_quetzales,
       referencia, concepto_id)
     select $1, $2, 'debito', $3, 100, 100, 'VOL' || g, $4 from generate_series(1, ${MOVIMIENTOS}) g`,
    [empresaId, e.cuentaBancariaId, HOY, await conceptoGeneral(e.propietario())],
  );
  await consultar(
    `insert into cuentas_por_pagar.pagos (empresa_id, proveedor_id, numero, forma, fecha, monto, movimiento_id)
     select $1, $2, n, 'nota_ligada', $3, 100, id
       from (select id, row_number() over (order by referencia) as n from bancos.movimientos
              where empresa_id = $1 and referencia like 'VOL%') m
      where n <= ${PAGOS}`,
    [empresaId, proveedor.proveedorId, HOY],
  );
  await consultar('analyze bancos.movimientos');
  await consultar('analyze cuentas_por_pagar.pagos');
}, 120_000);

describe('la lista de movimientos con más de 65,535 filas y 30,000 pagos', { timeout: 120_000 }, () => {
  it('responde completa y cada nota ligada dice con qué pago', async () => {
    const respuesta = await e
      .propietario()
      .get(`/api/bancos/movimientos/reporte?cuentaBancariaId=${e.cuentaBancariaId}`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo).slice(0, 500)).toBe(200);
    const filas = respuesta.cuerpo.filas as { referencia: string | null; ligas: unknown[]; puedeAnular: boolean }[];
    const delVolumen = filas.filter((fila) => fila.referencia?.startsWith('VOL'));
    expect(delVolumen).toHaveLength(MOVIMIENTOS);
    expect(delVolumen.filter((fila) => fila.ligas.length === 1 && !fila.puedeAnular)).toHaveLength(PAGOS);
  });
});
