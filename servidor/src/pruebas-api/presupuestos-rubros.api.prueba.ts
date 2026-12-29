import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/presupuestos/rubros';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;

const datos = (cambios: Record<string, unknown> = {}) => ({
  nombre: 'Registro de prueba',
  grupo: 'Registro de prueba',
  orden: 7,
  mide: 'ingreso',
  mueveDinero: true,
  pagaIva: true,
  activo: true,
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['presupuestos'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Generada', usuario: 'propietariogenerado', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
});

describe('rubros por API', () => {
  it('se registran, se listan y se cambian', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(`${RUTA}/${id}`, datos({ nombre: 'Registro cambiado' }));

    expect(creado.estado).toBe(201);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(cambiado.cuerpo);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toEqual([cambiado.cuerpo]);
    expect(cambiado.cuerpo.nombre).toBe('Registro cambiado');
  });

  it('se inactivan sin perder sus datos', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos({ nombre: 'Para inactivar' }));
    const inactivo = await cuenta.propietario.put(`${RUTA}/${creado.cuerpo.id}`, {
      ...datos({ nombre: 'Para inactivar', activo: false }),
    });

    expect(inactivo.cuerpo).toEqual({ ...creado.cuerpo, activo: false });
  });

  it('otra cuenta no los ve', async () => {
    const ajeno = await otraCuenta.propietario.post(RUTA, datos({ nombre: 'De la otra cuenta' }));

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo).toEqual([ajeno.cuerpo]);
  });

  it('lo exportado se puede revisar para importarlo de nuevo', async () => {
    await cuenta.propietario.post(RUTA, datos({ nombre: 'Para exportar' }));
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'rubros.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });

  it('el nombre no se repite, sin importar mayúsculas ni tildes', async () => {
    await cuenta.propietario.post(RUTA, datos({ nombre: 'Fertilización' }));
    const repetido = await cuenta.propietario.post(RUTA, datos({ nombre: 'FERTILIZACION' }));

    expect(repetido.estado).toBe(409);
    expect(repetido.cuerpo.error.mensaje).toBe('Ya existe un rubro con ese nombre.');
  });

  it('varios pueden ser el de la planilla (jornales y sueldos aparte)', async () => {
    const gasto = (nombre: string) => datos({ nombre, mide: 'gasto', esDePlanilla: true });
    const jornales = await cuenta.propietario.post(RUTA, gasto('Jornales'));
    const sueldos = await cuenta.propietario.post(RUTA, gasto('Sueldos'));

    expect([jornales.estado, sueldos.estado]).toEqual([201, 201]);
    expect(sueldos.cuerpo.esDePlanilla).toBe(true);
  });

  it('para registrar hace falta el permiso de crear', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['presupuestos.rubros.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
    expect((await lector.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await lector.get(`${RUTA}/plantilla`)).estado).toBe(403);
  });
});
