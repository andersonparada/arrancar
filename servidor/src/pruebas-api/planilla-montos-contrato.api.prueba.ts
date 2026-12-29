import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import { beforeAll, describe, expect, it } from 'vitest';
import { moduloPlanilla } from '../modulos/planilla/modulo.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { altaDeTrabajador, datosDePuesto, nuevaPersona, prepararEscenario } from './planilla-trabajadores.soporte.js';

/**
 * Contrato de `planilla.montos.ver` (S6): quien no lo tiene no ve un salario, un valor ni una cifra en ninguna ruta de
 * lectura ni de exportación de `/planilla`, ni en avisos ni en detalles. Las rutas salen del propio módulo, así que una
 * ruta nueva queda cubierta sola.
 */
const SALARIO_DEL_PUESTO = '137.37';
const SALARIO_DE_LA_PERSONA = '251.51';
const TARIFA_DEL_CONTRATISTA = '191.93';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let sinMontos: ClienteApi;
let ids: Record<string, string>;

/** Las rutas GET del módulo, tal como las registra (sin levantar la aplicación). */
async function rutasDeLectura(): Promise<string[]> {
  const app = Fastify();
  app.decorate('rateLimit', () => async () => undefined);
  app.decorate('createRateLimit', () => async () => ({ isAllowed: true }) as never);
  const urls: string[] = [];
  app.addHook('onRoute', (ruta) => {
    if ([ruta.method].flat().includes('GET')) urls.push(ruta.url);
  });
  await app.register(moduloPlanilla.rutas!);
  await app.close();
  return [...new Set(urls)];
}

const concretar = (url: string) =>
  `/api${url.replace(/:(\w+)/g, (_, nombre: string) => ids[nombre] ?? randomUUID())}${url.includes('propuesta') ? '?tipoDePago=jornal' : ''}`;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Contrato de montos',
    usuario: 'propietariocontratomontos',
    modulos: ['terceros', 'planilla'],
  });
  const escenario = await prepararEscenario(cuenta);
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(777, { salarioBase: SALARIO_DEL_PUESTO }),
  );
  const propio = { ...escenario, puestoId: puesto.cuerpo.id, terceroId: await nuevaPersona(cuenta) };
  const alta = altaDeTrabajador(propio, { condicion: { ajustes: { salarioBase: SALARIO_DE_LA_PERSONA } } });
  const trabajador = await cuenta.propietario.post('/api/planilla/trabajadores', alta);
  expect(trabajador.estado, JSON.stringify(trabajador.cuerpo)).toBe(201);
  ids = {
    puestoId: puesto.cuerpo.id,
    trabajadorId: trabajador.cuerpo.trabajador.id,
    condicionId: trabajador.cuerpo.condiciones[0].id,
    localidadId: escenario.localidadId,
    grupoDePagoId: escenario.grupoDePagoId,
  };
  const cuadrilla = await cuenta.propietario.post('/api/planilla/cuadrillas', {
    nombre: 'Contratista del contrato',
    clase: 'contratista',
    localidadId: escenario.localidadId,
    contratistaTerceroId: await nuevaPersona(cuenta, { esProveedor: true }),
    contratoEscrito: true,
    mediosPropios: true,
    empresaDirigeElTrabajo: false,
    documentoDeCobro: 'factura',
    tarifaDiaria: TARIFA_DEL_CONTRATISTA,
    vigenteDesde: '2026-03-02',
  });
  expect(cuadrilla.estado, JSON.stringify(cuadrilla.cuerpo)).toBe(201);
  ids.cuadrillaId = cuadrilla.cuerpo.cuadrilla?.id ?? cuadrilla.cuerpo.id;
  const permisos = (moduloPlanilla.permisos ?? [])
    .filter((permiso) => !permiso.soloSuperacceso && permiso.clave !== 'planilla.montos.ver')
    .map((permiso) => permiso.clave);
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Montos del contrato',
    permisos: [...permisos, 'empresas.localidades.ver-todas'],
  });
});

describe('contrato de planilla.montos.ver', () => {
  it('el propietario sí ve los salarios (la prueba mira algo)', async () => {
    const ficha = await cuenta.propietario.get(`/api/planilla/trabajadores/${ids.trabajadorId}`);

    expect(JSON.stringify(ficha.cuerpo)).toContain(SALARIO_DE_LA_PERSONA);
    expect(JSON.stringify((await cuenta.propietario.get('/api/planilla/puestos')).cuerpo)).toContain(
      SALARIO_DEL_PUESTO,
    );
  });

  it('ninguna ruta de lectura de /planilla entrega un salario a quien no ve montos', async () => {
    const urls = (await rutasDeLectura()).filter((url) => !url.endsWith('/exportar') && !url.endsWith('/plantilla'));
    expect(urls.length).toBeGreaterThan(10);

    for (const url of urls) {
      const respuesta = await sinMontos.get(concretar(url));
      const texto = JSON.stringify(respuesta.cuerpo);
      expect(respuesta.estado, url).toBeLessThan(500);
      expect(texto, url).not.toContain(SALARIO_DEL_PUESTO);
      expect(texto, url).not.toContain(SALARIO_DE_LA_PERSONA);
      expect(texto, url).not.toContain(TARIFA_DEL_CONTRATISTA);
      expect(texto, url).not.toMatch(/"salarioBase":"[\d.]+"/);
    }
  });

  it('exportar puestos, trabajadores, descuentos y saldos iniciales pide ver montos; las demás exportaciones no llevan salarios', async () => {
    const exportaciones = (await rutasDeLectura()).filter((url) => url.endsWith('/exportar'));

    expect(exportaciones).toEqual(
      expect.arrayContaining([
        '/planilla/puestos/exportar',
        '/planilla/trabajadores/exportar',
        '/planilla/descuentos/exportar',
        '/planilla/saldos-iniciales/exportar',
      ]),
    );
    for (const url of exportaciones) {
      const respuesta = await sinMontos.get(concretar(url));
      const conSalarios = [
        '/puestos/',
        '/trabajadores/',
        '/descuentos/',
        '/saldos-iniciales/',
        '/novedades/',
        '/planilla/cuadrillas/',
      ].some((parte) => url.includes(parte));
      // Los saldos iniciales y el reporte de la planilla son todo dinero: sin ver montos responde 400 `montos_sin_permiso`, nunca una cifra.
      // Los reportes de §13 que son dinero responden 400; datos incompletos y contingencia salen sin cifras.
      // «Trabajo por día» sale sin su columna de importe.
      const sinCifras = [
        '/datos-incompletos/',
        '/contingencia-laboral/',
        '/reportes/cuadrillas/',
        '/trabajo-por-dia/',
      ].some((parte) => `${url}/`.includes(parte));
      const esReporteDeDinero = url.includes('/reportes/') && !sinCifras;
      const esperado = url.includes('/planilla-del-periodo/') || esReporteDeDinero ? 400 : conSalarios ? 403 : 200;
      expect(respuesta.estado, url).toBe(esperado);
    }
  });
});
