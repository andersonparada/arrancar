import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/cultivos/destinos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;

const datos = (cambios: Record<string, unknown> = {}) => ({
  nombre: 'Registro de prueba',
  activo: true,
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'inventarios', 'parcelas', 'cultivos'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Generada', usuario: 'propietariogenerado', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
});

describe('destinos por API', () => {
  it('se registran, se listan y se cambian', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(`${RUTA}/${id}`, datos({ nombre: 'Registro cambiado' }));

    expect(creado.estado).toBe(201);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(cambiado.cuerpo);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toContainEqual(cambiado.cuerpo);
    expect(cambiado.cuerpo.nombre).toBe('Registro cambiado');
  });

  it('se inactivan sin perder sus datos', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const inactivo = await cuenta.propietario.put(`${RUTA}/${creado.cuerpo.id}`, datos({ activo: false }));

    expect(inactivo.cuerpo).toEqual({ ...creado.cuerpo, activo: false });
  });

  it('otra cuenta no los ve', async () => {
    const ajeno = await otraCuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo).toContainEqual(ajeno.cuerpo);
  });

  it('lo exportado se puede revisar para importarlo de nuevo', async () => {
    await cuenta.propietario.post(RUTA, datos());
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'destinos.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });

  it('para registrar hace falta el permiso de crear', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['cultivos.cultivos.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
    expect((await lector.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await lector.get(`${RUTA}/plantilla`)).estado).toBe(403);
  });

  it('se eliminan con el permiso de eliminar cultivos y dejan rastro', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos({ nombre: 'Destino para eliminar' }));
    const id = creado.cuerpo.id;
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin eliminar destinos',
      apellidos: 'Prueba',
      permisos: ['cultivos.cultivos.ver', 'cultivos.cultivos.editar'],
    });

    expect((await lector.delete(`${RUTA}/${id}`)).estado).toBe(403);
    expect((await cuenta.propietario.delete(`${RUTA}/${id}`)).estado).toBe(204);
    expect((await auditoriaDe(id)).map((e) => e.accion)).toEqual(['eliminar']);
  });

  it('si la empresa elimina todos los catálogos sugeridos, no se vuelven a sembrar', async () => {
    const modulos = ['terceros', 'libro-de-compras', 'inventarios', 'parcelas', 'cultivos'];
    const propia = await darDeAltaCuenta(entorno, { nombre: 'Vaciada', usuario: 'propietariovaciado', modulos });
    const catalogos = ['destinos', 'cultivos', 'tipos-de-labor', 'rubros'];

    for (const catalogo of catalogos) {
      const lista = await propia.propietario.get(`/api/cultivos/${catalogo}`);
      for (const registro of lista.cuerpo) {
        expect((await propia.propietario.delete(`/api/cultivos/${catalogo}/${registro.id}`)).estado).toBe(204);
      }
      expect(lista.cuerpo.length).toBeGreaterThan(0);
    }

    for (const catalogo of catalogos) {
      expect((await propia.propietario.get(`/api/cultivos/${catalogo}`)).cuerpo).toEqual([]);
    }
  });
});
