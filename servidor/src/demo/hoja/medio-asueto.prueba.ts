/**
 * A pedido, fuera de la suite común (punto 14): `DEMO_COMPLETA=1 npm run probar:cola -w servidor --
 * src/demo/hoja/medio-asueto.prueba.ts`. Lo que la hoja dice que sube T-1 en medio asueto y en asueto es lo que sube en
 * la aplicación.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CREDENCIALES_SOPORTE } from '../../pruebas-api/soporte/base-datos-de-prueba.js';
import { usarEntornoApi } from '../../pruebas-api/soporte/entorno-api.js';
import { calendarioDeLaDemo } from '../calendario.js';
import { cargarDemo } from '../carga.js';
import type { SesionesDeDemo } from '../cliente.js';
import { CAPORAL_DE_LA_FINCA, DUENA_DE_LA_FINCA } from '../finca/datos.js';
import { cargarInstalacionDeLaDemo } from '../instalacion.soporte.js';
import { pantallaDe } from './cuadrilla.js';
import { costoDeT1 } from './finca-cifras.js';
import { anotarElDiaDeLaFinca } from './guion-en-vivo.soporte.js';
import { armarHoja } from './hoja.js';
import { subidaDeT1 } from './subida-de-t1.js';

const [MEDIO_ASUETO, ASUETO] = ['2026-12-24', '2026-12-25'];
const EN_T1 = { porDia: 7, porHora: 1 };
const COMPLETA = !!process.env['DEMO_COMPLETA'];
const reloj = (dia: string) => new Date(`${dia}T15:00:00Z`);

// Solo el reloj, y avanza. Se pone antes de armar la aplicación: si el límite de inicios de sesión por minuto empezara a
// contar con la hora real, al atrasar el reloj pediría esperar horas.
beforeAll(() => {
  if (COMPLETA) vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true, now: reloj(MEDIO_ASUETO) });
});

const entorno = usarEntornoApi();
const calendario = calendarioDeLaDemo(MEDIO_ASUETO, MEDIO_ASUETO);

describe.skipIf(!COMPLETA)('la demo en asueto', () => {
  let sesiones: SesionesDeDemo;
  let hoja: string;

  beforeAll(async () => {
    cargarInstalacionDeLaDemo();
    const credenciales = { soporte: CREDENCIALES_SOPORTE, contrasena: 'contrasena-de-la-demo' };
    sesiones = await cargarDemo(entorno.app, credenciales, calendario);
    hoja = await armarHoja(sesiones, calendario);
  }, 600_000);

  afterAll(() => {
    vi.useRealTimers();
  });

  /** Lo que sube en la aplicación y lo que las cuentas de la hoja dicen que sube desde lo que había. */
  const sube = async (dia: string, comoEl = dia) => {
    const duena = await sesiones.de(DUENA_DE_LA_FINCA);
    const antes = await costoDeT1(duena);
    await anotarElDiaDeLaFinca(sesiones, dia, comoEl);
    const enPantalla = (await costoDeT1(duena)).estimado! - antes.estimado!;
    return { enPantalla, enLaHoja: subidaDeT1(EN_T1, dia, antes.pendiente) };
  };

  it('en medio asueto T-1 sube solo lo de quien regó por la mañana, como dice la hoja', async () => {
    expect(hoja).toContain('**NO sirve para enseñar.');
    expect(hoja).toContain('suben Q110.30');
    expect(await sube(MEDIO_ASUETO)).toEqual({ enPantalla: 11_030, enLaHoja: 11_030 });
  }, 120_000);

  it('en asueto entero no sube, aunque se anote a quienes vinieron', async () => {
    vi.setSystemTime(reloj(ASUETO));
    const propuesta = await pantallaDe(await sesiones.de(CAPORAL_DE_LA_FINCA), ASUETO);
    expect(propuesta.personas.filter(({ presente }) => presente)).toEqual([]);
    expect(await sube(ASUETO, MEDIO_ASUETO)).toEqual({ enPantalla: 0, enLaHoja: 0 });
  }, 120_000);
});
