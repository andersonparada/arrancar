import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const EMISOR = '/api/facturacion-fel/emisor';
const RESOLUCIONES = '/api/facturacion-fel/resoluciones';
let a: CuentaDePrueba;
let b: CuentaDePrueba;

beforeAll(async () => {
  a = await darDeAltaCuenta(entorno, { nombre: 'Emisora A', usuario: 'felemisora', modulos: ['facturacion-fel'] });
  b = await darDeAltaCuenta(entorno, { nombre: 'Emisora B', usuario: 'felemisorb', modulos: ['facturacion-fel'] });
});

const resolucion = (cambios: object = {}) => ({
  clase: 'pago_directo_isr',
  numero: 'RES-0001',
  fecha: '2026-01-05',
  vigenteDesde: '2026-01-01',
  vigenteHasta: '',
  ...cambios,
});

describe('datos del emisor por API', () => {
  it('empieza sin nada, guarda el correo en minúsculas y otra empresa no lo ve', async () => {
    expect((await a.propietario.get(EMISOR)).cuerpo).toEqual({ esDePractica: false, correoDeCopia: null });

    const guardado = await a.propietario.put(EMISOR, { correoDeCopia: 'Copias@Finca.test' });

    expect(guardado.cuerpo.correoDeCopia).toBe('copias@finca.test');
    expect((await b.propietario.get(EMISOR)).cuerpo.correoDeCopia).toBeNull();
  });

  it('dos resoluciones de la misma clase no se cruzan; al cerrar la primera entra la otra', async () => {
    const primera = await a.propietario.post(RESOLUCIONES, resolucion());
    expect(primera.estado).toBe(201);
    const otra = resolucion({ numero: 'RES-0002', vigenteDesde: '2026-07-01' });

    const cruzada = await a.propietario.post(RESOLUCIONES, otra);
    expect(cruzada.cuerpo.error.codigo).toBe('traslape');

    const cierre = `${RESOLUCIONES}/${primera.cuerpo.id}/cerrar`;
    expect((await a.propietario.post(cierre, { vigenteHasta: '2025-12-31' })).estado).toBe(400);
    expect((await a.propietario.post(cierre, { vigenteHasta: '2026-06-30' })).estado).toBe(200);
    expect((await a.propietario.post(RESOLUCIONES, otra)).estado).toBe(201);
    expect((await a.propietario.post(cierre, { vigenteHasta: '2026-05-31' })).cuerpo.error.codigo).toBe(
      'resolucion_ya_cerrada',
    );
  });

  it('las resoluciones de una empresa no existen para otra', async () => {
    const [una] = (await a.propietario.get(RESOLUCIONES)).cuerpo;

    expect((await b.propietario.get(RESOLUCIONES)).cuerpo).toEqual([]);
    const cierre = await b.propietario.post(`${RESOLUCIONES}/${una.id}/cerrar`, { vigenteHasta: '2027-01-01' });
    expect(cierre.estado).toBe(404);
  });

  it('solo soporte marca una empresa como de práctica', async () => {
    expect((await a.propietario.put(`${EMISOR}/practica`, { esDePractica: true })).estado).toBe(403);
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: b.empresaId });

    const marcada = await entorno.soporte.put(`${EMISOR}/practica`, { esDePractica: true });

    expect(marcada.cuerpo.esDePractica).toBe(true);
    expect((await b.propietario.get(EMISOR)).cuerpo.esDePractica).toBe(true);
  });
});
