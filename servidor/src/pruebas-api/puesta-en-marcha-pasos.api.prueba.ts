import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  CONTRASENA_DE_PRUEBA,
  crearUsuarioConPermisos,
  darDeAltaCuenta,
  type CuentaDePrueba,
} from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const NIT_VALIDO = '12345679';
const OTRO_NIT = '576937K';
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
/** Cuenta de un solo equipo, para el NIT «CF» y los miembros activos. */
let sola: CuentaDePrueba;
let fiscal: CuentaDePrueba;

/** El avance como `{ clave: hecho }`, para comparar sin importar el orden de los módulos. */
async function avanceDe(cliente: ClienteApi): Promise<Record<string, boolean | null>> {
  const respuesta = await cliente.get('/api/puesta-en-marcha');
  expect(respuesta.estado).toBe(200);
  return Object.fromEntries(
    respuesta.cuerpo.pasos.map((paso: { clave: string; hecho: boolean | null }) => [paso.clave, paso.hecho]),
  );
}

async function crearUsuarioYRol(quien: CuentaDePrueba, nombre: string) {
  const rol = await quien.propietario.post('/api/roles', { nombre: `Rol ${nombre}`, permisos: ['usuarios.ver'] });
  const usuario = await quien.propietario.post('/api/usuarios', {
    nombres: nombre,
    apellidos: 'Prueba',
    contrasena: CONTRASENA_DE_PRUEBA,
    empresaIds: [quien.empresaId],
    rolIds: [rol.cuerpo.id],
  });
  expect(usuario.estado).toBe(201);
  return usuario.cuerpo.id as string;
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Pasos', usuario: 'propietariopasos' });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Pasosajena', usuario: 'propietariopasosajeno' });
  sola = await darDeAltaCuenta(entorno, { nombre: 'Soloequipo', usuario: 'propietariosolo' });
  fiscal = await darDeAltaCuenta(entorno, {
    nombre: 'Fiscalpasos',
    usuario: 'propietariofiscalpasos',
    modulos: ['terceros', 'libro-de-compras'],
  });
  await ajena.propietario.put(`/api/empresas/${ajena.empresaId}`, { nombre: 'Ajena lista', nit: NIT_VALIDO });
  await ajena.propietario.put(`/api/empresas/${ajena.empresaId}/datos-fiscales`, { razonSocial: 'Ajena, S. A.' });
  await ajena.propietario.put(`/api/empresas/${ajena.empresaId}/carga-inicial`, { fechaDeInicio: '2026-01-01' });
  await crearUsuarioYRol(ajena, 'Uno');
  await crearUsuarioYRol(ajena, 'Dos');
});

describe('pasos de Configurar la empresa: estado inicial', () => {
  it('una empresa nueva no tiene hecho ningún paso, aunque otra cuenta ya los tenga todos', async () => {
    const avance = await avanceDe(cuenta.propietario);

    expect(avance).toEqual({
      'core.roles': false,
      'core.usuarios': false,
      'empresas.nit': false,
      'empresas.razon-social': false,
      'empresas.fecha-de-inicio': false,
      'empresas.localidades': false,
    });
  });

  it('la otra cuenta sí los tiene hechos (los roles y miembros de una no cuentan en la otra)', async () => {
    const avance = await avanceDe(ajena.propietario);

    expect(avance).toMatchObject({
      'core.roles': true,
      'core.usuarios': true,
      'empresas.nit': true,
      'empresas.razon-social': true,
      'empresas.fecha-de-inicio': true,
    });
  });
});

describe('pasos de empresas', () => {
  it('el NIT cuenta cuando existe y no es CF', async () => {
    // La API ya rechaza «CF» como NIT de la empresa (AY-7); una empresa anterior a esa regla puede tenerlo guardado.
    await comoPropietario('update core.empresas set nit = $1 where id = $2', ['CF', sola.empresaId]);
    expect((await avanceDe(sola.propietario))['empresas.nit']).toBe(false);

    await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}`, { nombre: 'Pasos', nit: OTRO_NIT });
    expect((await avanceDe(cuenta.propietario))['empresas.nit']).toBe(true);
  });

  it('la razón social y la fecha de inicio cuentan al guardarse', async () => {
    await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/datos-fiscales`, { razonSocial: 'Pasos, S. A.' });
    await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, { fechaDeInicio: '2026-01-01' });

    const avance = await avanceDe(cuenta.propietario);

    expect(avance['empresas.razon-social']).toBe(true);
    expect(avance['empresas.fecha-de-inicio']).toBe(true);
  });

  it('una localidad inactiva no cuenta; una activa sí', async () => {
    const tipos = await cuenta.propietario.get('/api/empresas/tipos-de-localidad');
    const localidad = {
      codigo: 'PA-01',
      nombre: 'Finca Pasos',
      tipoId: tipos.cuerpo[0].id,
      codigoEstablecimientoSat: null,
      nombreComercialSat: null,
      departamentoCodigo: '01',
      municipioCodigo: '01',
      direccion: 'Km 10',
      activo: false,
    };
    const creada = await cuenta.propietario.post('/api/empresas/localidades', localidad);
    expect((await avanceDe(cuenta.propietario))['empresas.localidades']).toBe(false);

    await cuenta.propietario.put(`/api/empresas/localidades/${creada.cuerpo.id}`, { ...localidad, activo: true });
    expect((await avanceDe(cuenta.propietario))['empresas.localidades']).toBe(true);
  });

  it('con «crear» o «ver» sin «ver todas» no hay paso de localidades (S-2)', async () => {
    const sinVerTodas = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sinvertodas',
      apellidos: 'Pasos',
      permisos: ['empresas.ver', 'empresas.editar', 'empresas.localidades.ver', 'empresas.localidades.crear'],
    });
    const sinVer = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sinver',
      apellidos: 'Pasos',
      permisos: ['empresas.ver', 'empresas.localidades.ver-todas', 'empresas.localidades.crear'],
    });

    expect(Object.keys(await avanceDe(sinVerTodas)).sort()).toEqual([
      'empresas.fecha-de-inicio',
      'empresas.nit',
      'empresas.razon-social',
    ]);
    expect(Object.keys(await avanceDe(sinVer))).toEqual([]);
  });
});

describe('pasos del núcleo', () => {
  it('«Roles» cuenta con más de un rol en la cuenta', async () => {
    await cuenta.propietario.post('/api/roles', { nombre: 'Bodeguero', permisos: ['usuarios.ver'] });

    expect((await avanceDe(cuenta.propietario))['core.roles']).toBe(true);
  });

  it('«Usuarios» cuenta con más de un miembro activo, y un usuario inactivo no suma', async () => {
    const id = await crearUsuarioYRol(sola, 'Marta');
    expect((await avanceDe(sola.propietario))['core.usuarios']).toBe(true);

    await sola.propietario.patch(`/api/usuarios/${id}`, { activo: false });
    expect((await avanceDe(sola.propietario))['core.usuarios']).toBe(false);
  });

  it('un rol con solo usuarios.crear no recibe «Usuarios» ni «Roles» (S-1)', async () => {
    const soloCrear = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solocrear',
      apellidos: 'Pasos',
      permisos: ['usuarios.crear', 'roles.crear'],
    });

    expect(await avanceDe(soloCrear)).toEqual({});
  });
});

describe('paso fiscal de Libro de compras', () => {
  it('sin Libro de compras activo no hay paso fiscal', async () => {
    expect(Object.keys(await avanceDe(cuenta.propietario))).not.toContain('libro-de-compras.datos-fiscales');
  });

  it('con Libro de compras: pendiente hasta que la empresa tiene la vigencia base, y no depende del régimen', async () => {
    expect((await avanceDe(fiscal.propietario))['libro-de-compras.datos-fiscales']).toBe(false);

    const guardada = await fiscal.propietario.put(`/api/empresas/${fiscal.empresaId}`, {
      nombre: 'Fiscal pasos',
      secciones: { 'libro-de-compras': { tipoDePersona: 'individual', regimenIva: 'pequeno_contribuyente' } },
    });
    expect(guardada.estado).toBe(200);
    expect((await avanceDe(fiscal.propietario))['libro-de-compras.datos-fiscales']).toBe(true);
  });

  it('avisa si la vigencia de hoy tiene un régimen derogado, sin tocar el paso de datos fiscales', async () => {
    const seccion = { tipoDePersona: 'individual', regimenIva: 'contribuyente_agropecuario', vigenteDesde: null };
    const guardar = (secciones: Record<string, unknown>) =>
      fiscal.propietario.put(`/api/empresas/${fiscal.empresaId}`, { nombre: 'Fiscal pasos', secciones });

    expect((await guardar({ 'libro-de-compras': seccion })).estado).toBe(200);
    const derogado = await avanceDe(fiscal.propietario);
    expect(derogado['libro-de-compras.regimen-vigente']).toBe(false);
    expect(derogado['libro-de-compras.datos-fiscales']).toBe(true);

    const vigente = { ...seccion, regimenIva: 'pequeno_contribuyente' };
    expect((await guardar({ 'libro-de-compras': vigente })).estado).toBe(200);
    expect((await avanceDe(fiscal.propietario))['libro-de-compras.regimen-vigente']).toBe(true);
  });

  describe('aviso del régimen vigente: solo mira la vigencia de hoy', () => {
    const PASO = 'libro-de-compras.regimen-vigente';
    const primerDiaDelMes = "date_trunc('month', current_date)::date";

    /** Reemplaza el historial de la empresa por las vigencias dadas (la API rechaza algunas combinaciones a propósito). */
    async function ponerHistorial(vigencias: { desde: string | null; regimen: string }[]) {
      await comoPropietario('delete from libro_de_compras.datos_fiscales_de_empresa where empresa_id = $1', [
        fiscal.empresaId,
      ]);
      for (const { desde, regimen } of vigencias) {
        const isr = regimen === 'general' ? 'utilidades' : null;
        await comoPropietario(
          `insert into libro_de_compras.datos_fiscales_de_empresa
             (empresa_id, vigente_desde, tipo_de_persona, regimen_iva, regimen_isr)
           values ($1, ${desde ?? 'null'}, 'individual', $2, $3)`,
          [fiscal.empresaId, regimen, isr],
        );
      }
    }

    it('base derogada con una vigencia posterior ya vigente en el régimen general: no avisa', async () => {
      await ponerHistorial([
        { desde: null, regimen: 'contribuyente_agropecuario' },
        { desde: `(${primerDiaDelMes} - interval '1 month')::date`, regimen: 'general' },
      ]);
      expect((await avanceDe(fiscal.propietario))[PASO]).toBe(true);
    });

    it('vigencia futura en un régimen derogado: no avisa hoy', async () => {
      await ponerHistorial([
        { desde: null, regimen: 'general' },
        { desde: `(${primerDiaDelMes} + interval '2 months')::date`, regimen: 'contribuyente_agropecuario' },
      ]);
      expect((await avanceDe(fiscal.propietario))[PASO]).toBe(true);
    });

    it('vigencia de hoy en un régimen derogado: avisa y el paso de datos fiscales sigue hecho', async () => {
      await ponerHistorial([
        { desde: null, regimen: 'general' },
        { desde: primerDiaDelMes, regimen: 'contribuyente_agropecuario' },
      ]);
      const avance = await avanceDe(fiscal.propietario);
      expect(avance[PASO]).toBe(false);
      expect(avance['libro-de-compras.datos-fiscales']).toBe(true);
    });
  });

  it('exige empresas.ver y empresas.editar: con solo «ver» no hay paso', async () => {
    const soloVer = await crearUsuarioConPermisos(entorno, fiscal, {
      nombres: 'Solover',
      apellidos: 'Fiscal',
      permisos: ['empresas.ver'],
    });

    expect(await avanceDe(soloVer)).toEqual({});
  });
});
