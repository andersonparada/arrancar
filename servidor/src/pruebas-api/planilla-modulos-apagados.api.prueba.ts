import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const PAGAR_AL_BANCO = ['planilla.declaraciones.pagar'];
const DE_BANCOS = 'planilla.retiros.tope';
const DE_CONTABILIDAD = 'planilla.contabilidad.registrar_provisiones';

const entorno = usarEntornoApi();
let sola: CuentaDePrueba;

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  sola = await darDeAltaCuenta(entorno, { nombre: 'SoloPlanilla', usuario: 'csoloplanilla', modulos });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: sola.empresaId });
});

describe('Planilla sin Bancos ni Contabilidad', () => {
  it('no ofrece el permiso de pagar por el banco y sí los de anticipos y reintegros, que sirven en efectivo', async () => {
    const { permisos } = (await sola.propietario.get('/api/sesion')).cuerpo;

    for (const permiso of PAGAR_AL_BANCO) expect(permisos).not.toContain(permiso);
    expect(permisos).toContain('planilla.anticipos.pagar');
    expect(permisos).toContain('planilla.descuentos.pagar_reintegros');
  });

  it('no ofrece las variables que solo sirven con esos módulos', async () => {
    const claves = (await entorno.soporte.get('/api/configuracion')).cuerpo.map((v: { clave: string }) => v.clave);

    expect(claves).toContain('planilla.anticipos.vales_del_periodo');
    expect(claves).not.toContain(DE_BANCOS);
    expect(claves).not.toContain(DE_CONTABILIDAD);
  });

  it('el reporte de sueldos no nombra los retiros', async () => {
    const reporte = await sola.propietario.get('/api/planilla/reportes/sueldos-pagados-y-por-pagar');

    expect(reporte.estado).toBe(200);
    expect(JSON.stringify(reporte.cuerpo)).not.toMatch(/retiro/i);
  });
});
