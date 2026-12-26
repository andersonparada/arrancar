/**
 * A pedido, fuera de la suite común (punto 14): `DEMO_COMPLETA=1 npm run probar:cola -w servidor --
 * src/demo/hoja/lunes-de-ensenar.prueba.ts`. Con el reloj en el lunes base, 4-1-2027, las cifras de T-1 salen al centavo.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CREDENCIALES_SOPORTE } from '../../pruebas-api/soporte/base-datos-de-prueba.js';
import { usarEntornoApi } from '../../pruebas-api/soporte/entorno-api.js';
import { calendarioDeLaDemo } from '../calendario.js';
import { cargarDemo } from '../carga.js';
import type { SesionesDeDemo } from '../cliente.js';
import { DUENA_DE_LA_FINCA } from '../finca/datos.js';
import { cargarInstalacionDeLaDemo } from '../instalacion.soporte.js';
import { costoDeT1 } from './finca-cifras.js';
import { anotarElDiaDeLaFinca } from './guion-en-vivo.soporte.js';
import { armarHoja } from './hoja.js';
import { PLANILLAS } from './retiro-en-vivo.soporte.js';

const LUNES = '2027-01-04';
const entorno = usarEntornoApi();
const calendario = calendarioDeLaDemo(LUNES, LUNES);
const cargar = !!process.env['DEMO_COMPLETA'];

describe.skipIf(!cargar)('la demo del lunes 4 de enero de 2027', () => {
  let sesiones: SesionesDeDemo;
  let hoja: string;

  beforeAll(async () => {
    // Solo el reloj, y avanza: si se detiene, el límite de inicios de sesión por minuto nunca se reinicia.
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true, now: new Date(`${LUNES}T15:00:00Z`) });
    cargarInstalacionDeLaDemo();
    const credenciales = { soporte: CREDENCIALES_SOPORTE, contrasena: 'contrasena-de-la-demo' };
    sesiones = await cargarDemo(entorno.app, credenciales, calendario);
    hoja = await armarHoja(sesiones, calendario);
  }, 600_000);

  afterAll(() => {
    vi.useRealTimers();
  });

  it('da las cifras de B con las fechas de ese lunes', () => {
    expect(hoja).toContain('Servicios Llovizna, S.A. (B): banco al 04/01/2027 Q33,000.00');
    expect(hoja).toContain(
      'Su resultado del 01/11/2026 al 31/12/2026: Q12,000.00; patrimonio al 31/12/2026: Q37,000.00',
    );
  });

  it('da el estimado y el total de T-1 al centavo, antes y después de guardar el día', async () => {
    expect(hoja).toContain('«Gastado»: Q149,570.78');
    expect(hoja).toContain('antes de guardarlo Q11,030.54; después Q12,795.42');
    expect(hoja).toContain('Total, antes Q160,601.32; después Q162,366.20');
    const duena = await sesiones.de(DUENA_DE_LA_FINCA);
    const registrado = 14_957_078;
    expect(await costoDeT1(duena)).toMatchObject({ registrado, estimado: 1_103_054, total: 16_060_132 });
    await anotarElDiaDeLaFinca(sesiones, LUNES);
    expect(await costoDeT1(duena)).toMatchObject({ registrado, estimado: 1_279_542, total: 16_236_620 });
    // Al aprobar la semana (minuto 7 a 10), sus 13,738.10 de T-1 pasan a registrado y solo queda estimado lo de hoy.
    const planillas = await duena.get<{ id: string; estado: string }[]>(PLANILLAS);
    await duena.post(`${PLANILLAS}/${planillas.find(({ estado }) => estado === 'calculada')!.id}/aprobar`, {
      motivoDiasSinAnotar: 'Semana de ejemplo: no se anotaron todos los días',
    });
    expect(await costoDeT1(duena)).toMatchObject({ registrado: 16_330_888, estimado: 176_489 });
  }, 120_000);
});
