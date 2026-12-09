import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/fiestas-locales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let localidadId: string;
let contador = 0;

const datos = (cambios: Record<string, unknown> = {}) => ({
  localidadId,
  nombre: `Feria ${++contador}`,
  repeticion: 'unica',
  mes: null,
  dia: null,
  fecha: `2026-04-${String(contador).padStart(2, '0')}`,
  medioDia: false,
  activo: true,
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Generada', usuario: 'propietariogenerado', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'FIN-1');
});

describe('fiestas locales por API', () => {
  it('se registran, se listan y se cambian', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(
      `${RUTA}/${id}`,
      datos({ nombre: 'Registro cambiado', fecha: creado.cuerpo.fecha }),
    );

    expect(creado.estado).toBe(201);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(cambiado.cuerpo);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toContainEqual(cambiado.cuerpo);
    expect(cambiado.cuerpo.nombre).toBe('Registro cambiado');
  });

  it('se inactivan sin perder sus datos', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const inactivo = await cuenta.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      datos({ nombre: creado.cuerpo.nombre, fecha: creado.cuerpo.fecha, activo: false }),
    );

    expect(inactivo.cuerpo).toEqual({ ...creado.cuerpo, activo: false });
  });

  it('otra cuenta no los ve', async () => {
    const localidadAjena = await crearLocalidadDePrueba(otraCuenta.propietario, 'AJ-1');
    const ajeno = await otraCuenta.propietario.post(RUTA, datos({ localidadId: localidadAjena }));

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo).toContainEqual(ajeno.cuerpo);
  });

  it('lo exportado se puede revisar para importarlo de nuevo', async () => {
    await cuenta.propietario.post(RUTA, datos());
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'fiestas-locales.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });

  it('rechaza fechas imposibles y una fiesta anual repetida en la localidad', async () => {
    expect(
      (await cuenta.propietario.post(RUTA, datos({ repeticion: 'anual', mes: 2, dia: 30, fecha: null }))).estado,
    ).toBe(400);
    await cuenta.propietario.post(RUTA, datos({ repeticion: 'anual', mes: 9, dia: 9, fecha: null }));

    expect(
      (await cuenta.propietario.post(RUTA, datos({ repeticion: 'anual', mes: 9, dia: 9, fecha: null }))).estado,
    ).toBe(409);
  });

  it('eliminar deja el rastro permanente con cómo estaba', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(204);
    const huella = await comoPropietario<{ anterior: { nombre: string } }>(
      "select anterior from core.auditoria where recurso = 'planilla.fiestas-locales' and registro_id = $1 and accion = 'eliminar'",
      [creado.cuerpo.id],
    );
    expect(huella[0]!.anterior.nombre).toBe(creado.cuerpo.nombre);
  });

  it('no se registra en una localidad inactiva', async () => {
    const inactiva = await crearLocalidadDePrueba(cuenta.propietario, 'FIN-OFF');
    const actual = (await cuenta.propietario.get(`/api/empresas/localidades/${inactiva}`)).cuerpo;
    await cuenta.propietario.put(`/api/empresas/localidades/${inactiva}`, { ...actual, activo: false });

    expect((await cuenta.propietario.post(RUTA, datos({ localidadId: inactiva }))).estado).toBe(400);
  });

  it('para registrar hace falta el permiso de crear', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['planilla.fiestas-locales.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
    expect((await lector.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await lector.get(`${RUTA}/plantilla`)).estado).toBe(403);
  });
});
