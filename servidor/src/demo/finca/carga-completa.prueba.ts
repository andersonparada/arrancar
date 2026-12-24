/**
 * A pedido, fuera de la suite común (punto 14): `DEMO_COMPLETA=1 npm run probar:cola -w servidor --
 * src/demo/finca/carga-completa.prueba.ts`. Carga la demo con una fecha fija y altera un dato de la finca.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { CREDENCIALES_SOPORTE } from '../../pruebas-api/soporte/base-datos-de-prueba.js';
import { usarEntornoApi } from '../../pruebas-api/soporte/entorno-api.js';
import { calendarioDeLaDemo } from '../calendario.js';
import { cargarDemo } from '../carga.js';
import { cargarInstalacionDeLaDemo } from '../instalacion.soporte.js';
import type { ClienteDeDemo, SesionesDeDemo } from '../cliente.js';
import { comprobarFinca } from './comprobar.js';
import { DUENA_DE_LA_FINCA, OFICINA_DE_LA_FINCA } from './datos.js';

const entorno = usarEntornoApi();
const calendario = calendarioDeLaDemo('2026-12-21', '2026-12-21');

describe.skipIf(!process.env['DEMO_COMPLETA'])('la carga completa de la finca', () => {
  let sesiones: SesionesDeDemo;
  let duena: ClienteDeDemo;

  beforeAll(async () => {
    cargarInstalacionDeLaDemo(calendario);
    const credenciales = { soporte: CREDENCIALES_SOPORTE, contrasena: 'contrasena-de-la-demo' };
    sesiones = await cargarDemo(entorno.app, credenciales, calendario);
    duena = await sesiones.de(DUENA_DE_LA_FINCA);
  }, 600_000);

  it('pasa la comprobación', async () => {
    await expect(comprobarFinca(duena, calendario)).resolves.toEqual([]);
  }, 60_000);

  it('con un pago de más, la comprobación falla y dice qué cifra', async () => {
    const oficina = await sesiones.de(OFICINA_DE_LA_FINCA);
    const [cuenta] = await oficina.get<{ id: string }[]>('/api/bancos/cuentas-bancarias');
    const conceptos = await oficina.get<{ id: string; nombre: string }[]>('/api/bancos/conceptos');
    await oficina.post('/api/bancos/notas', {
      ...{ cuentaBancariaId: cuenta!.id, tipo: 'debito', fecha: calendario.dia, monto: '100.00' },
      ...{ referencia: 'Pago de más', beneficiario: null, observaciones: null },
      conceptoId: conceptos.find(({ nombre }) => nombre === 'Jornales de campo')!.id,
    });
    const diferencias = await comprobarFinca(duena, calendario);
    const texto = diferencias.join('\n');
    expect(texto).toContain(`en el banco, Jornales de campo del ${calendario.dia}: hay -100.00`);
    expect(texto).toContain('saldo del banco');
  }, 60_000);
});
