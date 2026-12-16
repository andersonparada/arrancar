import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { correlativos } from '../modulos/core/compartido/infraestructura/persistencia/correlativos.tablas.js';
import { transaccionEnCurso } from '../modulos/core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DefinicionPasoDePuestaEnMarcha } from '../modulos/core/modulos-sistema/definicion-modulo.js';
import { moduloCore } from '../modulos/core/modulo.js';
import { moduloBancos } from '../modulos/bancos/modulo.js';
import { moduloEmpresas } from '../modulos/empresas/modulo.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const MARCA = 'marca-de-prueba-ay';

/** Marca puesta solo en la empresa de la prueba: así se ve de qué empresa lee cada paso (la RLS de `correlativos`). */
const pasoDeMarca: DefinicionPasoDePuestaEnMarcha = {
  clave: 'core.marca',
  permisos: ['usuarios.ver', 'usuarios.crear'],
  hecho: async () => {
    const filas = await transaccionEnCurso().execute(
      sql`select exists(select 1 from core.correlativos where clave = ${MARCA}) as hay`,
    );
    return filas.rows[0]?.hay === true;
  },
};
const pasoQueFalla: DefinicionPasoDePuestaEnMarcha = {
  clave: 'core.falla',
  permisos: ['usuarios.ver'],
  hecho: async () => {
    await transaccionEnCurso().execute(sql`select 1 / 0 as texto_secreto_de_error`);
    return true;
  },
};
const pasoQueEscribe: DefinicionPasoDePuestaEnMarcha = {
  clave: 'core.escribe',
  permisos: ['usuarios.ver'],
  hecho: async () => {
    await transaccionEnCurso()
      .insert(correlativos)
      .values({ empresaId: await empresaActiva(), clave: 'escrita' });
    return true;
  },
};
const espiaDeBancos = vi.fn(async () => true);
const pasoDeBancos: DefinicionPasoDePuestaEnMarcha = {
  clave: 'bancos.cuenta',
  permisos: ['usuarios.ver'],
  hecho: espiaDeBancos,
};

async function empresaActiva(): Promise<string> {
  const filas = await transaccionEnCurso().execute(sql`select current_setting('app.empresa_id') as id`);
  return String(filas.rows[0]?.id);
}

let cuentaA: CuentaDePrueba;
let cuentaB: CuentaDePrueba;
let otraEmpresaDeA: string;
const claves = (cuerpo: { pasos: { clave: string }[] }) => cuerpo.pasos.map((paso) => paso.clave);

beforeAll(async () => {
  moduloCore.puestaEnMarcha = [pasoDeMarca, pasoQueFalla, pasoQueEscribe];
  moduloBancos.puestaEnMarcha = [pasoDeBancos];
  // Aquí solo se prueban los pasos de prueba; los reales de Empresas tienen su propio archivo.
  moduloEmpresas.puestaEnMarcha = [];
  cuentaA = await darDeAltaCuenta(entorno, { nombre: 'Aguilar', usuario: 'aaguilar' });
  cuentaB = await darDeAltaCuenta(entorno, { nombre: 'Barrios', usuario: 'bbarrios', modulos: ['bancos'] });
  otraEmpresaDeA = (await cuentaA.propietario.post('/api/empresas', { nombre: 'Hermana de Aguilar' })).cuerpo.id;
  await comoPropietario('insert into core.correlativos (empresa_id, clave) values ($1, $2)', [
    cuentaA.empresaId,
    MARCA,
  ]);
});

afterAll(() => {
  delete moduloCore.puestaEnMarcha;
  delete moduloBancos.puestaEnMarcha;
  delete moduloEmpresas.puestaEnMarcha;
});

describe('GET /api/puesta-en-marcha: acceso', () => {
  it('sin sesión responde 401', async () => {
    expect((await entorno.nuevoCliente().get('/api/puesta-en-marcha')).estado).toBe(401);
  });

  it('sin empresa activa responde con el error de falta de empresa', async () => {
    const respuesta = await entorno.soporte.get('/api/puesta-en-marcha');

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('falta_la_empresa_activa');
  });

  it('un usuario sin ningún permiso de los pasos recibe una lista vacía', async () => {
    const sinPermisos = await crearUsuarioConPermisos(entorno, cuentaA, {
      nombres: 'Vacio',
      apellidos: 'Aguilar',
      permisos: [],
    });

    const respuesta = await sinPermisos.get('/api/puesta-en-marcha');

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo).toEqual({ pasos: [] });
  });

  it('un rol con solo usuarios.crear no recibe el paso que pide también usuarios.ver (S-1)', async () => {
    const soloCrear = await crearUsuarioConPermisos(entorno, cuentaA, {
      nombres: 'Creador',
      apellidos: 'Aguilar',
      permisos: ['usuarios.crear'],
    });

    expect((await soloCrear.get('/api/puesta-en-marcha')).cuerpo).toEqual({ pasos: [] });
  });

  it('responde con Cache-Control private, no-store', async () => {
    const respuesta = await cuentaA.propietario.get('/api/puesta-en-marcha');

    expect(respuesta.cabeceras['cache-control']).toBe('private, no-store');
  });
});

describe('GET /api/puesta-en-marcha: cálculo', () => {
  it('un paso que falla da null sin texto del error y los demás responden', async () => {
    const respuesta = await cuentaA.propietario.get('/api/puesta-en-marcha');

    expect(respuesta.cuerpo.pasos).toEqual([
      { clave: 'core.marca', hecho: true },
      { clave: 'core.falla', hecho: null },
      { clave: 'core.escribe', hecho: null },
    ]);
    expect(JSON.stringify(respuesta.cuerpo)).not.toContain('secreto');
  });

  it('un hecho que intenta escribir falla (solo lectura) y no deja nada', async () => {
    await cuentaA.propietario.get('/api/puesta-en-marcha');

    const escritas = await comoPropietario('select 1 from core.correlativos where clave = $1', ['escrita']);
    expect(escritas).toHaveLength(0);
  });

  it('con Bancos apagado no hay paso de Bancos y su hecho no se llama (S-3)', async () => {
    const respuesta = await cuentaA.propietario.get('/api/puesta-en-marcha');

    expect(claves(respuesta.cuerpo)).not.toContain('bancos.cuenta');
    expect(espiaDeBancos).not.toHaveBeenCalled();
  });

  it('con Bancos activo sí se calcula', async () => {
    const respuesta = await cuentaB.propietario.get('/api/puesta-en-marcha');

    expect(claves(respuesta.cuerpo)).toContain('bancos.cuenta');
    expect(espiaDeBancos).toHaveBeenCalled();
  });
});

describe('GET /api/puesta-en-marcha: aislamiento', () => {
  it('lo de otra cuenta no cambia el estado: la marca de A no se ve desde B', async () => {
    const deB = await cuentaB.propietario.get('/api/puesta-en-marcha');

    expect(deB.cuerpo.pasos[0]).toEqual({ clave: 'core.marca', hecho: false });
  });

  it('lo de otra empresa de la misma cuenta tampoco: con la hermana activa la marca no se ve', async () => {
    const hermana = entorno.nuevoCliente();
    await hermana.iniciarSesion(cuentaA.usuario, 'contrasena-de-prueba');
    await hermana.get('/api/sesion');
    await hermana.put('/api/sesion/empresa-activa', { empresaId: otraEmpresaDeA });

    expect((await hermana.get('/api/puesta-en-marcha')).cuerpo.pasos[0]).toEqual({ clave: 'core.marca', hecho: false });
  });

  it('soporte en una empresa ajena recibe los pasos y solo lee de esa empresa', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuentaB.empresaId });
    const enB = await entorno.soporte.get('/api/puesta-en-marcha');
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuentaA.empresaId });
    const enA = await entorno.soporte.get('/api/puesta-en-marcha');

    expect(enB.cuerpo.pasos[0]).toEqual({ clave: 'core.marca', hecho: false });
    expect(enA.cuerpo.pasos[0]).toEqual({ clave: 'core.marca', hecho: true });
  });
});

describe('GET /api/puesta-en-marcha: límite', () => {
  it('a la solicitud 31 en un minuto responde 429', async () => {
    const usuario = await crearUsuarioConPermisos(entorno, cuentaA, {
      nombres: 'Limite',
      apellidos: 'Aguilar',
      permisos: [],
    });
    const estados: number[] = [];
    for (let i = 0; i < 31; i++) estados.push((await usuario.get('/api/puesta-en-marcha')).estado);

    expect(estados.slice(0, 30).every((estado) => estado === 200)).toBe(true);
    expect(estados[30]).toBe(429);
  });
});
