import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearLocalidadDePrueba, cuerpoDeParcela, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';

const entorno = usarEntornoApi();
const RUTA = '/api/parcelas/catalogos';
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let lector: ClienteApi;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Catálogos de parcelas',
    usuario: 'propietariocatalogos',
    modulos: ['terceros', 'parcelas'],
  });
  // Con parcelas.parcelas.ver y .crear basta para elegir; los permisos de localidades solo le sirven para crear la suya.
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Decatalogos',
    permisos: [
      'parcelas.parcelas.ver',
      'parcelas.parcelas.crear',
      'empresas.localidades.ver',
      'empresas.localidades.crear',
      'empresas.tipos-de-localidad.ver',
    ],
  });
  lector = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Solo',
    apellidos: 'Lecturacatalogos',
    permisos: ['parcelas.parcelas.ver'],
  });
  await crearLocalidadDePrueba(cuenta.propietario, 'CAT-1');
  await crearLocalidadDePrueba(encargado, 'CAT-2');
});

describe('catálogos de parcelas por API', () => {
  it('ofrecen solo las localidades que el operador ve, por nombre, y los inmuebles activos', async () => {
    const respuesta = await encargado.get(RUTA);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.localidades).toEqual([expect.objectContaining({ nombre: 'Finca CAT-2' })]);
    expect(respuesta.cuerpo.inmuebles).toEqual([]);
  });

  it('el dueño de la cuenta ve todas, ordenadas por nombre', async () => {
    const nombres = (await cuenta.propietario.get(RUTA)).cuerpo.localidades.map(
      ({ nombre }: { nombre: string }) => nombre,
    );

    expect(nombres).toEqual(['Finca CAT-1', 'Finca CAT-2']);
  });

  it('ofrecen los tipos de parcela sin pedir su permiso, sembrando la lista sugerida en una empresa nueva', async () => {
    const respuesta = await encargado.get(RUTA);
    const nombres = respuesta.cuerpo.tipos.map(({ nombre }: { nombre: string }) => nombre);

    expect(nombres.length).toBeGreaterThan(0);
    expect(nombres).toEqual(['Lote', 'Parcela', 'Tablón', 'Cuadro', 'Sección', 'Pante', 'Potrero', 'Bosque']);
    expect(respuesta.cuerpo.tipos[0]).toEqual({ id: expect.any(String), nombre: expect.any(String), activo: true });
    expect((await encargado.get('/api/parcelas/tipos-de-parcela')).estado).toBe(403);
  });

  it('las localidades para los filtros de reportes bastan con parcelas.reportes.ver, sin crear ni editar parcelas', async () => {
    const contador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Contador',
      apellidos: 'Dereportes',
      permisos: ['parcelas.reportes.ver', 'empresas.localidades.ver'],
    });
    const ruta = `${RUTA}/localidades`;

    expect((await contador.get(RUTA)).estado).toBe(403);
    const respuesta = await contador.get(ruta);
    expect(respuesta.estado).toBe(200);
    expect(Array.isArray(respuesta.cuerpo.localidades)).toBe(true);
    expect(respuesta.cuerpo.inmuebles).toBeUndefined();
    expect((await lector.get(ruta)).estado).toBe(403);
  });

  it('quien solo ve las parcelas no necesita elegir nada y no los recibe', async () => {
    expect((await lector.get(RUTA)).estado).toBe(403);
  });

  it('los catálogos de contratos ofrecen localidades y terceros por nombre, y piden poder crear o editar contratos', async () => {
    await crearTerceroDePrueba(cuenta.propietario, 'Zeta Hermanos');
    await crearTerceroDePrueba(cuenta.propietario, 'Alfa Inversiones');
    const respuesta = await cuenta.propietario.get('/api/parcelas/contratos/catalogos');

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.localidades.length).toBeGreaterThan(0);
    const nombres = respuesta.cuerpo.contrapartes.map(({ nombre }: { nombre: string }) => nombre);
    expect(nombres).toEqual(['Alfa Inversiones', 'Zeta Hermanos']);
    expect((await lector.get('/api/parcelas/contratos/catalogos')).estado).toBe(403);
  });

  it('los catálogos de contratos ofrecen las parcelas activas a quien registra contratos sin poder ver parcelas', async () => {
    const contador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Contratista',
      apellidos: 'Sinparcelas',
      permisos: [
        'parcelas.contratos.ver',
        'parcelas.contratos.crear',
        'parcelas.parcelas.crear',
        'parcelas.parcelas.editar',
        'parcelas.tipos-de-parcela.ver',
        'empresas.localidades.ver',
        'empresas.localidades.crear',
        'empresas.tipos-de-localidad.ver',
      ],
    });
    // La localidad y las parcelas quedan asignadas a quien las crea: así las ve sin tener el permiso de ver parcelas.
    const localidadId = await crearLocalidadDePrueba(contador, 'CAT-3');
    const base = { localidadId, tipoId: await tipoDeParcelaDePrueba(contador) };
    const crear = (codigo: string, nombre: string) =>
      contador.post('/api/parcelas/parcelas', cuerpoDeParcela(base, { codigo, nombre }));
    const activa = await crear('A-1', 'Activa');
    const inactiva = await crear('A-2', 'Inactiva');
    expect(inactiva.estado).toBe(201);
    await contador.post(`/api/parcelas/parcelas/${inactiva.cuerpo.id}/inactivar`, {});

    const respuesta = await contador.get('/api/parcelas/contratos/catalogos');

    expect(respuesta.estado).toBe(200);
    expect((await contador.get('/api/parcelas/parcelas')).estado).toBe(403);
    expect(respuesta.cuerpo.parcelas).toEqual([
      { id: activa.cuerpo.id, localidadId, parcelaMadreId: null, codigo: 'A-1', nombre: 'Activa' },
    ]);
  });
});
