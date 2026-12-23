/** CC-3: las labores que se agregan con un botón por cultivo y su unidad de pago sugerida. */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BASE_DE_CULTIVOS as BASE,
  MODULOS_DE_CULTIVOS,
  listarCatalogo as listar,
  usarEntornoApi,
} from './cultivos.soporte.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = `${BASE}/tipos-de-labor/sugeridas`;
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

beforeAll(async () => {
  const modulos = MODULOS_DE_CULTIVOS;
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Sugeridas', usuario: 'csugeridas', modulos });
});

const labor = async (nombre: string) => (await listar(cuenta, 'tipos-de-labor')).find((tipo) => tipo.nombre === nombre);

describe('labores sugeridas por API', () => {
  it('ofrece las tres listas aun antes de haber visto el catálogo', async () => {
    const respuesta = await cuenta.propietario.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.map((lista: { clave: string }) => lista.clave)).toEqual(['tabaco', 'milpa', 'papaya']);
    expect(JSON.stringify(respuesta.cuerpo)).not.toContain('Corte para silo');
  });

  it('agrega lo marcado con su rubro y unidad, y pone la unidad a la que ya existía', async () => {
    const solicitud = { lista: 'papaya', labores: ['Ahoyado', 'Empaque'], unidades: ['Corte'] };

    const respuesta = await cuenta.propietario.post(RUTA, solicitud);

    expect(respuesta.cuerpo).toEqual({ creadas: ['Ahoyado', 'Empaque'], conUnidad: ['Corte'] });
    expect(await labor('Ahoyado')).toMatchObject({ unidadSugerida: 'hoyo', rubroNombre: 'Preparación de tierra' });
    expect(await labor('Empaque')).toMatchObject({ unidadSugerida: 'caja', aplicaInsumos: true });
    expect(await labor('Corte')).toMatchObject({ unidadSugerida: 'caja', esCosecha: true });
    expect((await cuenta.propietario.post(RUTA, solicitud)).cuerpo).toEqual({ creadas: [], conUnidad: [] });
  });

  it('quien solo crea agrega labores, pero no toca las que ya existen', async () => {
    const usuario = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Carlos',
      apellidos: 'Crea',
      permisos: ['cultivos.tipos-de-labor.crear'],
    });

    const conUnidad = await usuario.post(RUTA, { lista: 'tabaco', unidades: ['Ensartado'] });
    const soloCrear = await usuario.post(RUTA, { lista: 'tabaco', labores: ['Capado'] });

    expect(conUnidad.estado).toBe(403);
    expect(soloCrear.cuerpo).toEqual({ creadas: ['Capado'], conUnidad: [] });
  });

  it('sin permiso de crear no se ven ni se agregan', async () => {
    const usuario = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Marta',
      apellidos: 'Mira',
      permisos: ['cultivos.tipos-de-labor.ver'],
    });

    expect((await usuario.get(RUTA)).estado).toBe(403);
    expect((await usuario.post(RUTA, { lista: 'milpa', labores: ['Dobla'] })).estado).toBe(403);
  });
});
