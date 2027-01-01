/**
 * A pedido, fuera de la suite común: `DEMO_COMPLETA=1 npm run probar:cola -w servidor --
 * src/demo/carniceria/carga-completa.prueba.ts`. Carga la demo entera con `--carniceria` y el reloj de hoy (o el de
 * `herramientas/probar-en-fecha.sh`), comprueba las dos empresas del Potrerito y hace en vivo lo que manda la hoja.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../modulos/core/compartido/dominio/fecha-local.js';
import { CREDENCIALES_SOPORTE } from '../../pruebas-api/soporte/base-datos-de-prueba.js';
import { usarEntornoApi } from '../../pruebas-api/soporte/entorno-api.js';
import { calendarioDeLaDemo } from '../calendario.js';
import { cargarDemo } from '../carga.js';
import type { SesionesDeDemo } from '../cliente.js';
import { comprobarCuenta } from '../comprobar-cuentas.js';
import { comprobarGuia } from '../comprobar-guia.js';
import { CUENTA_DE_LACTEOS_Y_CARNES } from '../cuentas-datos.js';
import { seccionDeLaCarniceria } from '../hoja/carniceria.js';
import { cargarInstalacionDeLaDemo } from '../instalacion.soporte.js';
import { comprobarQueseria } from '../queseria/comprobar.js';
import { hacerEnVivo as hacerEnVivoEnLaQueseria } from '../queseria/en-vivo.soporte.js';
import { DUENA_DE_LA_QUESERIA } from '../queseria/datos.js';
import { comprobarCarniceria } from './comprobar.js';
import { CAJERA_DE_LA_CARNICERIA, CORTE_DE_LA_CARNICERIA, DUENO_DE_LA_CARNICERIA } from './datos.js';
import { hacerEnVivo } from './en-vivo.soporte.js';
import type { ActoresDeLaCarniceria } from './quien.js';

const entorno = usarEntornoApi();
const hoy = fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION);
const calendario = { ...calendarioDeLaDemo(hoy, hoy), conQueseria: true as const, conCarniceria: true as const };

describe.skipIf(!process.env['DEMO_COMPLETA'])('la carga completa de la carnicería', () => {
  let sesiones: SesionesDeDemo;
  let actores: ActoresDeLaCarniceria;

  beforeAll(async () => {
    cargarInstalacionDeLaDemo();
    const credenciales = { soporte: CREDENCIALES_SOPORTE, contrasena: 'contrasena-de-la-demo' };
    sesiones = await cargarDemo(entorno.app, credenciales, calendario);
    actores = {
      dueno: await sesiones.de(DUENO_DE_LA_CARNICERIA),
      corte: await sesiones.de(CORTE_DE_LA_CARNICERIA),
      cajera: await sesiones.de(CAJERA_DE_LA_CARNICERIA),
      soporte: await sesiones.de(DUENO_DE_LA_CARNICERIA),
    };
  }, 900_000);

  it('pasa la comprobación de las dos empresas y deja la guía de Inicio cumplida', async () => {
    await expect(comprobarCuenta(CUENTA_DE_LACTEOS_Y_CARNES, sesiones)).resolves.toEqual([]);
    await expect(comprobarQueseria(await sesiones.de(DUENA_DE_LA_QUESERIA), calendario)).resolves.toEqual([]);
    await expect(comprobarCarniceria(actores.dueno, calendario)).resolves.toEqual([]);
    await expect(comprobarGuia(sesiones, [CUENTA_DE_LACTEOS_Y_CARNES])).resolves.toEqual([]);
  }, 180_000);

  it('la hoja dice que son de ejemplo y que el dictamen no sirve ante la SAT', async () => {
    const texto = JSON.stringify(await seccionDeLaCarniceria(actores.dueno, calendario));
    expect(texto).toContain('precios y rendimientos de ejemplo');
    expect(texto).toContain('no sirve ante la SAT');
    const margenes = JSON.stringify(await actores.dueno.get('/api/inventarios/mermas'));
    expect(margenes).toContain('no sirve ante la SAT');
  }, 60_000);

  it('en vivo, lo que manda la hoja da sus cifras, en las dos empresas', async () => {
    await hacerEnVivo(actores, calendario.dia);
    const duena = await sesiones.de(DUENA_DE_LA_QUESERIA);
    await hacerEnVivoEnLaQueseria(duena, calendario.dia);
  }, 180_000);
});
