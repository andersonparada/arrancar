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
    cargarInstalacionDeLaDemo(calendario);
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
    expect(hoja).toContain('antes de guardarlo Q124,424.46; después Q126,189.35');
    expect(hoja).toContain('Total, antes Q162,242.56; después Q164,007.45');
    const duena = await sesiones.de(DUENA_DE_LA_FINCA);
    expect(await costoDeT1(duena)).toMatchObject({ estimado: 12_442_446, total: 16_224_256 });
    await anotarElDiaDeLaFinca(sesiones, LUNES);
    expect(await costoDeT1(duena)).toMatchObject({ estimado: 12_618_935, total: 16_400_745 });
  }, 120_000);
});
