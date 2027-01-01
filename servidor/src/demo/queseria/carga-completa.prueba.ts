/**
 * A pedido, fuera de la suite común: `DEMO_COMPLETA=1 npm run probar:cola -w servidor --
 * src/demo/queseria/carga-completa.prueba.ts`. Carga la demo entera con `--queseria` y el reloj de hoy (o el de
 * `herramientas/probar-en-fecha.sh`) y hace en vivo lo que la hoja de la quesería manda.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../modulos/core/compartido/dominio/fecha-local.js';
import { CREDENCIALES_SOPORTE } from '../../pruebas-api/soporte/base-datos-de-prueba.js';
import { usarEntornoApi } from '../../pruebas-api/soporte/entorno-api.js';
import { calendarioDeLaDemo } from '../calendario.js';
import { cargarDemo } from '../carga.js';
import type { ClienteDeDemo, SesionesDeDemo } from '../cliente.js';
import { comprobarCuenta } from '../comprobar-cuentas.js';
import { comprobarGuia } from '../comprobar-guia.js';
import { CUENTA_DE_LA_QUESERIA } from '../cuentas-datos.js';
import { cargarInstalacionDeLaDemo } from '../instalacion.soporte.js';
import { comprobarQueseria } from './comprobar.js';
import { hacerEnVivo } from './en-vivo.soporte.js';
import { seccionDeLaQueseria } from '../hoja/queseria.js';
import { DUENA_DE_LA_QUESERIA } from './datos.js';

const entorno = usarEntornoApi();
const hoy = fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION);
const calendario = { ...calendarioDeLaDemo(hoy, hoy), conQueseria: true as const };

describe.skipIf(!process.env['DEMO_COMPLETA'])('la carga completa de la quesería', () => {
  let sesiones: SesionesDeDemo;
  let duena: ClienteDeDemo;

  beforeAll(async () => {
    cargarInstalacionDeLaDemo();
    const credenciales = { soporte: CREDENCIALES_SOPORTE, contrasena: 'contrasena-de-la-demo' };
    sesiones = await cargarDemo(entorno.app, credenciales, calendario);
    duena = await sesiones.de(DUENA_DE_LA_QUESERIA);
  }, 600_000);

  it('pasa la comprobación y deja la guía de Inicio cumplida', async () => {
    await expect(comprobarCuenta(CUENTA_DE_LA_QUESERIA, sesiones)).resolves.toEqual([]);
    await expect(comprobarQueseria(duena, calendario)).resolves.toEqual([]);
    await expect(comprobarGuia(sesiones, [CUENTA_DE_LA_QUESERIA])).resolves.toEqual([]);
  }, 120_000);

  it('en vivo, lo que manda la hoja da sus cifras', async () => {
    await hacerEnVivo(duena, calendario.dia);
  }, 120_000);

  it('la hoja dice que son de ejemplo y lo que queda después del 5 %', async () => {
    const hoja = await seccionDeLaQueseria(duena, calendario);
    const texto = JSON.stringify(hoja);
    expect(texto).toContain('precios y rendimientos de ejemplo');
    expect(texto).toContain('Q354.92');
  }, 60_000);
});
