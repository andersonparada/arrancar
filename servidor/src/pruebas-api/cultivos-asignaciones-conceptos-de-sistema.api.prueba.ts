/** Asignaciones de costos (CU-5): un egreso con concepto de sistema no es costo asignable (evita contarlo dos veces). */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '../modulos/core/contratos/libro-de-compras.contratos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso, consultar } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  RUTA_POR_ASIGNAR,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  registrarEgreso,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
const propietario = () => propietarioDe(e);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'asigsistema');
});

afterAll(() => vi.restoreAllMocks());

describe('egresos de Bancos con concepto de sistema', () => {
  it('un egreso con concepto de sistema (pago a proveedor) no se ofrece ni se asigna: su costo ya está en la factura', async () => {
    const cicloId = await nuevoCicloDe(e);
    const movimientoId = await registrarEgreso(e, '150.00');
    await consultar(
      `update bancos.movimientos set concepto_id = (select id from bancos.conceptos
         where empresa_id = $2 and clave_de_sistema = 'pago_a_proveedor') where id = $1`,
      [movimientoId, e.siembras.cuenta.empresaId],
    );

    const respuesta = await propietario().post(
      RUTA,
      cuerpoDeAsignacion(e, { origen: 'movimiento_bancario', origenId: movimientoId, cicloId, monto: '150' }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(
      (await propietario().get(RUTA_POR_ASIGNAR)).cuerpo.movimientos.map(
        (m: { movimientoId: string }) => m.movimientoId,
      ),
    ).not.toContain(movimientoId);
  });
});
