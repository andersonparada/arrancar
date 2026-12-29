/** Los cierres de la demo de la oficina contra las rutas de verdad, que la carga completa solo recorre a pedido. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from '../../pruebas-api/soporte/entorno-api.js';
import { contabilizarEn } from '../../pruebas-api/soporte/escenario-de-cierre-mensual.js';
import { empresaConCuentas } from '../../pruebas-api/soporte/escenario-de-partidas-api.js';
import { CONTRASENA_DE_PRUEBA } from '../../pruebas-api/soporte/escenarios.js';
import { ClienteDeDemo } from '../cliente.js';
import { Diferencias } from '../comparar.js';
import { comprobarCierres } from './comprobar-cierres.js';
import { cerrarMeses } from './contabilidad.js';
import type { Libros } from './empresa.js';
import type { PlanDeLaOficina } from './plan.js';

const entorno = usarEntornoApi();
let contadora: ClienteDeDemo;

beforeAll(async () => {
  const empresa = await empresaConCuentas(entorno, 'cierresdedemo');
  await contabilizarEn(empresa, '2026-01-15');
  await contabilizarEn(empresa, '2026-02-15');
  contadora = new ClienteDeDemo(entorno.app);
  await contadora.iniciarSesion(empresa.cuenta.usuario, CONTRASENA_DE_PRUEBA);
  await contadora.entrarEnUnaEmpresa();
});

describe('los cierres de la demo de la oficina', () => {
  it('cierra los meses con la huella de su revisión y comprueba que el último no pide motivo', async () => {
    const diferencias = new Diferencias('Demo');
    const plan = { meses: [{ mes: '2026-01' }, { mes: '2026-02' }] } as PlanDeLaOficina;

    await cerrarMeses({ contadora } as Libros, ['2026-01']);
    await comprobarCierres({ cliente: contadora, diferencias }, plan);

    expect(diferencias.lista).toEqual([]);
  });
});
