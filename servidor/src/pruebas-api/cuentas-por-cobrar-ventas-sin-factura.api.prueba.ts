import { beforeAll, describe, expect, it } from 'vitest';
import { fincaDePractica, type FincaDePractica } from './facturacion-fel.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';

const RUTA = '/api/cuentas-por-cobrar/ventas-sin-factura';
const MODULOS = ['terceros', 'libro-de-compras', 'libro-de-ventas', 'cuentas-por-cobrar'];
const entorno = usarEntornoApi();
let finca: FincaDePractica;

beforeAll(async () => {
  finca = await fincaDePractica(entorno, { usuario: 'duenoajustefel', nit: '1234567-9', modulos: MODULOS });
});

describe('ventas sin factura al terminar el mes', () => {
  it('con Factura electrónica se consultan y se confirman; sin ventas pendientes no hay nada', async () => {
    const lista = await finca.propietario.get(`${RUTA}?mes=2026-01`);
    const confirmada = await finca.propietario.post(`${RUTA}/confirmar`, { mes: '2026-01' });
    const malEscrito = await finca.propietario.get(`${RUTA}?mes=2026-13`);

    expect(lista.cuerpo, JSON.stringify(lista.cuerpo)).toEqual([]);
    expect(confirmada.cuerpo).toEqual({ ajustadas: 0 });
    expect(malEscrito.estado).toBe(400);
  });

  it('quien factura en el portal no ve nada de esto y declara como siempre, sin motivo', async () => {
    const portal = await darDeAltaCuenta(entorno, { nombre: 'Portal', usuario: 'duenoportalajuste', modulos: MODULOS });
    const lista = await portal.propietario.get(`${RUTA}?mes=2026-01`);
    const declarado = await portal.propietario.post('/api/libro-de-compras/periodos/2026-01/declarar', {
      formulario: 'sin_formulario',
    });

    expect([403, 404]).toContain(lista.estado);
    expect(declarado.cuerpo.error?.codigo).not.toBe('declaracion_con_facturas_pendientes');
  });
});
