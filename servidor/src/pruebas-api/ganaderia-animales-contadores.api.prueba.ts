import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let sinPermiso: ClienteApi;
let fincaDelPropietario: string;
let fincaDelEncargado: string;
let contador = 0;

const animal = (localidadId: string, categoria: string, cambios: Record<string, unknown> = {}) => ({
  arete: `C${++contador}`,
  especie: 'bovino',
  sexo: categoria === 'toro' ? 'macho' : 'hembra',
  proposito: 'cria',
  categoria,
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  ...cambios,
});

const permisos = (acciones: string[]) => [
  ...acciones.map((accion) => `ganaderia.animales.${accion}`),
  'empresas.localidades.ver',
  'empresas.localidades.crear',
  'empresas.tipos-de-localidad.ver',
];

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Contadores', usuario: 'propietariocontadores', modulos });
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Decontadores',
    permisos: permisos(['ver', 'crear']),
  });
  sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Permisodecontadores',
    permisos: ['empresas.localidades.ver'],
  });
  fincaDelPropietario = await crearLocalidadDePrueba(cuenta.propietario, 'CON-1');
  fincaDelEncargado = await crearLocalidadDePrueba(encargado, 'CON-2');
});

describe('cabezas por categoría por API', () => {
  it('cuenta todo el hato por categoría, no solo una página, y respeta los filtros', async () => {
    for (const categoria of ['vaca', 'vaca', 'vaca', 'toro']) {
      const alta = await cuenta.propietario.post(RUTA, animal(fincaDelPropietario, categoria));
      expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
    }
    const marcada = await cuenta.propietario.post(RUTA, animal(fincaDelPropietario, 'vaca', { arete: 'ZZ9' }));

    expect(marcada.estado, JSON.stringify(marcada.cuerpo)).toBe(201);
    const todas = await cuenta.propietario.get(`${RUTA}/cabezas-por-categoria?limite=1`);
    const buscada = await cuenta.propietario.get(`${RUTA}/cabezas-por-categoria?texto=ZZ`);

    expect(todas.estado).toBe(200);
    expect(todas.cuerpo).toEqual(
      expect.arrayContaining([
        { categoria: 'vaca', cantidad: 4 },
        { categoria: 'toro', cantidad: 1 },
      ]),
    );
    expect(buscada.cuerpo).toEqual(expect.arrayContaining([{ categoria: 'vaca', cantidad: 1 }]));
    expect(buscada.cuerpo).toHaveLength(1);
  });

  it('cada encargado cuenta solo los animales de sus fincas', async () => {
    await encargado.post(RUTA, animal(fincaDelEncargado, 'novilla'));

    const cuentas = (await encargado.get(`${RUTA}/cabezas-por-categoria`)).cuerpo as { categoria: string }[];

    expect(cuentas.map((c) => c.categoria)).toEqual(['novilla']);
  });

  it('exige el permiso de ver animales', async () => {
    expect((await sinPermiso.get(`${RUTA}/cabezas-por-categoria`)).estado).toBe(403);
  });
});

describe('búsqueda por texto por API', () => {
  it('con una página corta, el animal cuyo arete es exactamente lo escrito va primero', async () => {
    for (const arete of ['105', '115', '125', '5']) {
      const alta = await cuenta.propietario.post(RUTA, animal(fincaDelPropietario, 'vaca', { arete }));
      expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
    }

    const respuesta = await cuenta.propietario.get(`${RUTA}?texto=5&limite=1`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.map(({ arete }: { arete: string }) => arete)).toEqual(['5']);
  });
});
