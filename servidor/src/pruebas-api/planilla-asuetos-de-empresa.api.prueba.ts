import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/planilla/asuetos-de-empresa';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let localidadId: string;
let contador = 0;

const datos = (cambios: Record<string, unknown> = {}) => ({
  localidadId,
  nombre: `Asueto ${++contador}`,
  repeticion: 'unica',
  mes: null,
  dia: null,
  fecha: `2027-04-${String(contador).padStart(2, '0')}`,
  medioDia: false,
  activo: true,
  ...cambios,
});

const anual = (mes: number, dia: number, cambios: Record<string, unknown> = {}) =>
  datos({ repeticion: 'anual', mes, dia, fecha: null, ...cambios });

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Generada', usuario: 'propietariogenerado', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'FIN-1');
});

describe('asuetos de la empresa por API', () => {
  it('se registran, se listan y se cambian', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(
      `${RUTA}/${id}`,
      datos({ nombre: 'Registro cambiado', fecha: creado.cuerpo.fecha }),
    );

    expect(creado.estado).toBe(201);
    expect(cambiado.cuerpo.nombre).toBe('Registro cambiado');
    expect(cambiado.cuerpo.avisos).toEqual([]);
    const { avisos, ...guardado } = cambiado.cuerpo;
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(guardado);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toContainEqual(guardado);
  });

  it('sin localidad rige en todas', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos({ localidadId: null }));

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo).toMatchObject({ localidadId: null, localidadNombre: null });
  });

  it('se inactivan sin perder sus datos', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const inactivo = await cuenta.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      datos({ nombre: creado.cuerpo.nombre, fecha: creado.cuerpo.fecha, activo: false }),
    );

    expect(inactivo.cuerpo).toEqual({ ...creado.cuerpo, activo: false, avisos: [] });
  });

  it('al inactivar un asueto anual con más de un año avisa de la condición adquirida', async () => {
    const creado = await cuenta.propietario.post(RUTA, anual(3, 3));
    await comoPropietario(
      "update planilla.asuetos_de_empresa set creado_en = now() - interval '2 years' where id = $1",
      [creado.cuerpo.id],
    );

    const inactivo = await cuenta.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      anual(3, 3, { nombre: creado.cuerpo.nombre, activo: false }),
    );

    expect(inactivo.estado).toBe(200);
    expect(inactivo.cuerpo.avisos).toHaveLength(1);
  });

  it('otra cuenta no los ve', async () => {
    const localidadAjena = await crearLocalidadDePrueba(otraCuenta.propietario, 'AJ-1');
    const ajeno = await otraCuenta.propietario.post(RUTA, datos({ localidadId: localidadAjena }));

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    const { avisos, ...suyo } = ajeno.cuerpo;
    expect(avisos).toEqual([]);
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo).toContainEqual(suyo);
  });

  it('lo exportado se puede revisar para importarlo de nuevo', async () => {
    await cuenta.propietario.post(RUTA, datos());
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'asuetos-de-empresa.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });

  it('rechaza fechas imposibles y un asueto anual repetido el mismo día', async () => {
    expect((await cuenta.propietario.post(RUTA, anual(2, 30))).estado).toBe(400);
    await cuenta.propietario.post(RUTA, anual(9, 9));

    expect((await cuenta.propietario.post(RUTA, anual(9, 9))).estado).toBe(409);
  });

  it('el repetido también se detecta sin localidad, y uno inactivo no estorba', async () => {
    const primero = await cuenta.propietario.post(RUTA, anual(10, 10, { localidadId: null }));

    expect((await cuenta.propietario.post(RUTA, anual(10, 10, { localidadId: null }))).estado).toBe(409);
    await cuenta.propietario.put(
      `${RUTA}/${primero.cuerpo.id}`,
      anual(10, 10, { localidadId: null, nombre: primero.cuerpo.nombre, activo: false }),
    );
    expect((await cuenta.propietario.post(RUTA, anual(10, 10, { localidadId: null }))).estado).toBe(201);
  });

  it('eliminar deja el rastro permanente con cómo estaba', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(204);
    const huella = await comoPropietario<{ anterior: { nombre: string } }>(
      "select anterior from core.auditoria where recurso = 'planilla.asuetos-de-empresa' and registro_id = $1 and accion = 'eliminar'",
      [creado.cuerpo.id],
    );
    expect(huella[0]!.anterior.nombre).toBe(creado.cuerpo.nombre);
    const permanente = await comoPropietario<{ recurso: string }>(
      "select recurso from core.recursos_de_auditoria_permanente where recurso = 'planilla.asuetos-de-empresa'",
      [],
    );
    expect(permanente).toHaveLength(1);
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
      permisos: ['planilla.asuetos-de-empresa.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
    expect((await lector.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await lector.get(`${RUTA}/plantilla`)).estado).toBe(403);
  });

  it('con acceso limitado a localidades, ve los de todas y los suyos, pero no los de otra localidad', async () => {
    const propia = await crearLocalidadDePrueba(cuenta.propietario, 'ALC-1');
    const vedada = await crearLocalidadDePrueba(cuenta.propietario, 'ALC-2');
    const enVedada = await cuenta.propietario.post(RUTA, datos({ localidadId: vedada }));
    const enPropia = await cuenta.propietario.post(RUTA, datos({ localidadId: propia }));
    const deTodas = await cuenta.propietario.post(RUTA, datos({ localidadId: null }));
    const trabajador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Alcance',
      apellidos: 'Limitado',
      permisos: [
        'empresas.localidades.ver',
        'planilla.asuetos-de-empresa.ver',
        'planilla.asuetos-de-empresa.crear',
        'planilla.asuetos-de-empresa.editar',
      ],
    });
    const id = (await trabajador.get('/api/sesion')).cuerpo.usuario.id as string;
    await cuenta.propietario.put(`/api/empresas/localidades/accesos/${id}`, { localidadIds: [propia] });
    const edicion = (asueto: { cuerpo: { nombre: string; fecha: string } }, localidad: string) =>
      datos({ localidadId: localidad, nombre: asueto.cuerpo.nombre, fecha: asueto.cuerpo.fecha });

    const visibles = ((await trabajador.get(RUTA)).cuerpo as Array<{ id: string }>).map((a) => a.id);
    expect(visibles).toContain(enPropia.cuerpo.id);
    expect(visibles).toContain(deTodas.cuerpo.id);
    expect(visibles).not.toContain(enVedada.cuerpo.id);
    expect((await trabajador.get(`${RUTA}/${enVedada.cuerpo.id}`)).estado).toBe(404);
    expect((await trabajador.put(`${RUTA}/${enVedada.cuerpo.id}`, edicion(enVedada, vedada))).estado).toBe(404);
    expect((await trabajador.post(RUTA, datos({ localidadId: vedada }))).estado).toBe(404);
    expect((await trabajador.post(RUTA, datos({ localidadId: propia }))).estado).toBe(201);
  });
});
