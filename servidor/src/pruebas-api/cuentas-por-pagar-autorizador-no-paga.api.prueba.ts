/**
 * AB-7 (QA): «quien autorizó no paga» (diseño de aprobaciones §3.8, Q-A3). La regla es del paso AB-4, que todavía no está
 * en `main`: la ayuda de las variables ya dice «una autoriza la factura y otra registra el pago», pero hoy la misma persona
 * puede hacer las dos cosas aun con las aprobaciones encendidas. La prueba queda marcada como fallo conocido (`it.fails`):
 * cuando AB-4 llegue, pasará a fallar y habrá que quitarle la marca.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpautorizadornopaga');
  await fijarAprobaciones(entorno, e.mundo.escenario.cuenta.empresaId, {
    ...SIN_APROBACIONES,
    cheques: true,
    niveles: NIVELES_DE_PRUEBA,
  });
});

describe('con las aprobaciones encendidas', () => {
  it.fails('quien autorizó la factura no registra su pago (AB-4, pendiente)', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo('300.00');

    const respuesta = await e.pagar(e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeGreaterThanOrEqual(400);
  });
});
