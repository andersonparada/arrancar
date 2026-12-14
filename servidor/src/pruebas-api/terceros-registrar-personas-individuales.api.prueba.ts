import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { bd } from '../modulos/core/base-datos/conexion.js';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { correlativos } from '../modulos/core/compartido/infraestructura/persistencia/correlativos.tablas.js';
import {
  transaccionEnCurso,
  UnidadDeTrabajoPostgres,
} from '../modulos/core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../modulos/core/contratos/terceros.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const unidadDeTrabajo = new UnidadDeTrabajoPostgres(bd);
const DPI = '1234567890101';
const DPI_DEL_LOTE = '2345678130101';
const DPI_DEL_INACTIVO = '4567010010101';
let cuenta: CuentaDePrueba;
let operador: Operador;

class RechazoDelDestino extends Error {}

async function idDelSoporte(): Promise<string> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  const { rows } = await conexion.query<{ id: string }>('select id from core.usuarios where es_superacceso');
  await conexion.end();
  return rows[0]!.id;
}

interface Persona {
  nombres: string;
  apellidos: string;
  dpi: string | null;
  nit: string | null;
}

function persona(cambios: Partial<Persona> = {}): Persona {
  return { nombres: 'Marta', apellidos: 'López', dpi: null, nit: null, ...cambios };
}

function registrar(...personas: Persona[]) {
  return mediador.enviar(operador, 'terceros.registrar_personas_individuales', { personas });
}

function enTransaccion<T>(accion: () => Promise<T>): Promise<T> {
  return unidadDeTrabajo.ejecutar(operador, accion);
}

async function buscar(texto: string) {
  return (await cuenta.propietario.get(`/api/terceros?texto=${texto}`)).cuerpo;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Rapida', usuario: 'propietariorapida', modulos: ['terceros'] });
  operador = {
    empresaId: cuenta.empresaId,
    cuentaId: cuenta.cuentaId,
    usuarioId: await idDelSoporte(),
    esSuperacceso: true,
  };
});

describe('orden terceros.registrar_personas_individuales por el mediador', () => {
  it('crea personas sin papeles, con y sin DPI, y repetir el DPI no las duplica', async () => {
    const primera = await enTransaccion(() => registrar(persona({ dpi: DPI }), persona({ nombres: 'Sin documento' })));
    const segunda = await enTransaccion(() => registrar(persona({ nombres: 'Otra', dpi: DPI })));

    expect(primera.personas.map((p) => p.creado)).toEqual([true, true]);
    expect(segunda.personas[0]).toEqual({ ...primera.personas[0], creado: false });
    const ficha = (await cuenta.propietario.get(`/api/terceros/${primera.personas[0]!.terceroId}`)).cuerpo;
    expect(ficha).toMatchObject({ tipo: 'individual', nombres: 'Marta', apellidos: 'López', dpi: DPI });
    expect(ficha.cliente).toBeNull();
    expect(ficha.proveedor).toBeNull();
  });

  it('un DPI repetido dentro del mismo lote sale una sola vez', async () => {
    const { personas } = await enTransaccion(() =>
      registrar(persona({ dpi: DPI_DEL_LOTE }), persona({ dpi: DPI_DEL_LOTE })),
    );

    expect(personas.map((p) => p.creado)).toEqual([true, false]);
    expect(personas[1]!.terceroId).toBe(personas[0]!.terceroId);
  });

  it('un rechazo de quien manda deshace todo el lote', async () => {
    const operacion = enTransaccion(async () => {
      await transaccionEnCurso().insert(correlativos).values({ empresaId: operador.empresaId, clave: 'antes-alta' });
      await registrar(persona({ nombres: 'Fantasma' }));
      throw new RechazoDelDestino();
    });

    await expect(operacion).rejects.toThrow(RechazoDelDestino);
    expect(await buscar('Fantasma')).toEqual([]);
  });

  it('un NIT de otro tercero se rechaza con nit_ya_registrado y deshace el lote', async () => {
    await enTransaccion(() => registrar(persona({ nombres: 'ConNit', nit: '576937K' })));

    const operacion = enTransaccion(() =>
      registrar(persona({ nombres: 'Antes' }), persona({ nombres: 'Repite', nit: '576937K' })),
    );

    await expect(operacion).rejects.toMatchObject({ codigo: 'nit_ya_registrado' });
    expect(await buscar('Antes')).toEqual([]);
  });

  it('un tercero inactivo con ese DPI se rechaza con tercero_inactivo', async () => {
    const { personas } = await enTransaccion(() => registrar(persona({ nombres: 'Baja', dpi: DPI_DEL_INACTIVO })));
    const id = personas[0]!.terceroId;
    const ficha = (await cuenta.propietario.get(`/api/terceros/${id}`)).cuerpo;
    await cuenta.propietario.put(`/api/terceros/${id}`, { ...ficha, activo: false });

    const operacion = enTransaccion(() => registrar(persona({ dpi: DPI_DEL_INACTIVO })));

    await expect(operacion).rejects.toMatchObject({ codigo: 'tercero_inactivo' });
  });
});
