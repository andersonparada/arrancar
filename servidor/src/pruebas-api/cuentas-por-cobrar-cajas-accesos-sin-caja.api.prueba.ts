import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const ACCESOS = '/api/cuentas-por-cobrar/cajas/accesos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let propietarioId: string;
let directaId: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Accesos sin caja',
    usuario: 'propietarioaccesossincaja',
    modulos: ['terceros', 'cuentas-por-cobrar'],
  });
  propietarioId = (await cuenta.propietario.get('/api/sesion')).cuerpo.usuario.id as string;
  const cajas = (await cuenta.propietario.get(`${ACCESOS}/cajas`)).cuerpo as Array<{ id: string; clase: string }>;
  directaId = cajas.find((c) => c.clase === 'directa')!.id;
});

describe('accesos a la caja directa con la función caja apagada', () => {
  it('asigna y quita la directa aunque la caja esté apagada (§24.8-M)', async () => {
    const asignada = await cuenta.propietario.put(`${ACCESOS}/${propietarioId}`, { cajaIds: [directaId] });
    expect(asignada.estado).toBe(200);

    const quitada = await cuenta.propietario.put(`${ACCESOS}/${propietarioId}`, { cajaIds: [] });
    expect(quitada.estado).toBe(200);
  });
});
