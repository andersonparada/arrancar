import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const CONEXIONES = '/api/facturacion-fel/conexiones';
let practica: CuentaDePrueba;
let normal: CuentaDePrueba;
let conexionId: string;

beforeAll(async () => {
  practica = await darDeAltaCuenta(entorno, {
    nombre: 'Práctica',
    usuario: 'felpractica',
    modulos: ['facturacion-fel'],
  });
  normal = await darDeAltaCuenta(entorno, { nombre: 'Normal', usuario: 'felnormal', modulos: ['facturacion-fel'] });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: practica.empresaId });
  await entorno.soporte.put('/api/facturacion-fel/emisor/practica', { esDePractica: true });
  await ponerNit('1234567-9');
});

const simulada = (cambios: object = {}) => ({
  nombre: 'Simulada',
  certificador: 'simulador',
  uso: 'operacion',
  ...cambios,
});

const ponerNit = (nit: string, motivoDelNit?: string) =>
  practica.propietario.put(`/api/empresas/${practica.empresaId}`, { nombre: 'Finca de práctica', nit, motivoDelNit });

describe('conexiones por API', () => {
  it('ofrece solo el simulador y cada empresa usa el que le toca', async () => {
    const certificadores = (await practica.propietario.get('/api/facturacion-fel/certificadores')).cuerpo;

    const ajena = await normal.propietario.post(CONEXIONES, simulada());
    const desconocido = await normal.propietario.post(CONEXIONES, simulada({ certificador: 'infile' }));

    expect(certificadores.map((uno: { clave: string }) => uno.clave)).toEqual(['simulador']);
    expect((await normal.propietario.get('/api/facturacion-fel/certificadores')).cuerpo).toEqual([]);
    expect(ajena.cuerpo.error.codigo).toBe('conexion_no_disponible');
    expect(desconocido.cuerpo.error.codigo).toBe('conexion_no_disponible');
  });

  it('crea, prueba y activa la de práctica; otra empresa no la ve ni la toca', async () => {
    const creada = await practica.propietario.post(CONEXIONES, simulada());
    expect(creada.estado).toBe(201);
    conexionId = creada.cuerpo.id;
    expect((await practica.propietario.post(CONEXIONES, simulada())).estado).toBe(409);

    const prueba = await practica.propietario.post(`${CONEXIONES}/${conexionId}/probar`, {});
    const activada = await practica.propietario.post(`${CONEXIONES}/${conexionId}/activar`, {});

    expect(prueba.cuerpo).toMatchObject({ correcta: true });
    expect(activada.estado).toBe(204);
    expect((await normal.propietario.get(CONEXIONES)).cuerpo).toEqual([]);
    expect((await normal.propietario.post(`${CONEXIONES}/${conexionId}/cerrar`, {})).estado).toBe(404);
  });

  it('credenciales: pide la contraseña de verdad y no admite campos que el certificador no pide', async () => {
    const ruta = `${CONEXIONES}/${conexionId}/credenciales`;
    const credenciales = { llave: 'no-debe-salir' };

    const mala = await practica.propietario.put(ruta, { contrasena: 'otra-cosa', credenciales });

    expect(mala.cuerpo.error.codigo).toBe('credencial_incorrecta');
    expect(JSON.stringify(mala.cuerpo)).not.toContain('no-debe-salir');
  });

  it('quien solo ve no crea, no prueba ni cambia el emisor', async () => {
    const mirona = await crearUsuarioConPermisos(entorno, practica, {
      nombres: 'Solo',
      apellidos: 'Mira',
      permisos: ['facturacion-fel.conexiones.ver', 'facturacion-fel.datos-del-emisor.ver'],
    });

    expect((await mirona.get(CONEXIONES)).estado).toBe(200);
    expect((await mirona.post(CONEXIONES, simulada({ nombre: 'Otra' }))).estado).toBe(403);
    expect((await mirona.post(`${CONEXIONES}/${conexionId}/probar`, {})).estado).toBe(403);
    expect((await mirona.put('/api/facturacion-fel/emisor', { correoDeCopia: '' })).estado).toBe(403);
  });

  it('con la conexión activa no se cambia el NIT; cerrada, sí', async () => {
    const frenado = await ponerNit('1000002-K', 'Estaba mal escrito');
    expect(frenado.cuerpo.error.codigo).toBe('nit_con_conexion_activa');

    expect((await practica.propietario.post(`${CONEXIONES}/${conexionId}/retirar`, {})).estado).toBe(204);
    expect((await practica.propietario.post(`${CONEXIONES}/${conexionId}/cerrar`, {})).estado).toBe(204);

    expect((await ponerNit('1000002-K', 'Estaba mal escrito')).estado).toBe(200);
    expect((await practica.propietario.get(CONEXIONES)).cuerpo).toMatchObject([
      { estado: 'cerrada', nitDelEmisor: '12345679' },
    ]);
  });
});
