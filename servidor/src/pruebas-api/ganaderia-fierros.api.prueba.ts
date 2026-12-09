import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/fierros';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let contador = 0;

const datos = (cambios: Record<string, unknown> = {}) => ({
  nombre: `Fierro ${++contador}`,
  numeroDeRegistro: `REG-${contador}`,
  fechaDeRegistro: '2026-01-15',
  registradoEn: 'MAGA',
  titular: 'Don Pedro',
  activo: true,
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Fierros', usuario: 'propietariofierros', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
});

describe('fierros por API', () => {
  it('se registran, se listan y se cambian', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(
      `${RUTA}/${id}`,
      datos({ nombre: 'Fierro cambiado', numeroDeRegistro: 'REG-CAMBIADO' }),
    );

    expect(creado.estado).toBe(201);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(cambiado.cuerpo);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toContainEqual(cambiado.cuerpo);
    expect(cambiado.cuerpo.nombre).toBe('Fierro cambiado');
  });

  it('el nombre no se repite aunque cambien mayúsculas o tildes, ni el número de registro', async () => {
    await cuenta.propietario.post(RUTA, datos({ nombre: 'La Cruz', numeroDeRegistro: 'NUM-UNICO' }));

    const mismoNombre = await cuenta.propietario.post(RUTA, datos({ nombre: ' la CRUZ ' }));
    const mismoNumero = await cuenta.propietario.post(RUTA, datos({ numeroDeRegistro: 'NUM-UNICO' }));

    expect(mismoNombre.estado).toBe(409);
    expect(mismoNumero.estado).toBe(409);
    expect(mismoNumero.cuerpo.error.detalles).toMatchObject({ campo: 'numeroDeRegistro' });
  });

  it('la fecha de registro no puede ser futura', async () => {
    const futura = await cuenta.propietario.post(RUTA, datos({ fechaDeRegistro: '2999-01-01' }));

    expect(futura.estado).toBe(400);
    expect(futura.cuerpo.error.codigo).toBe('fecha_futura');
  });

  it('una clave de más en el cuerpo es un error', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, datos({ imagenArchivoId: crypto.randomUUID() }));

    expect(respuesta.estado).toBe(400);
  });

  it('se inactivan sin perder sus datos, y quedan en la auditoría', async () => {
    const cuerpo = datos();
    const creado = await cuenta.propietario.post(RUTA, cuerpo);
    const inactivo = await cuenta.propietario.put(`${RUTA}/${creado.cuerpo.id}`, { ...cuerpo, activo: false });

    expect(inactivo.cuerpo).toEqual({ ...creado.cuerpo, activo: false });
    const entradas = await comoPropietario(
      "select accion from core.auditoria where recurso = 'ganaderia.fierros' and registro_id = $1",
      [creado.cuerpo.id],
    );
    expect(entradas).toEqual([{ accion: 'inactivar' }]);
  });

  it('se eliminan y queda el rastro en la auditoría', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const eliminado = await cuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`);

    expect(eliminado.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(404);
    const entradas = await comoPropietario(
      "select accion, anterior->>'nombre' as nombre from core.auditoria where recurso = 'ganaderia.fierros' and registro_id = $1",
      [creado.cuerpo.id],
    );
    expect(entradas).toEqual([{ accion: 'eliminar', nombre: creado.cuerpo.nombre }]);
  });

  it('otra cuenta no los ve', async () => {
    const ajeno = await otraCuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await cuenta.propietario.delete(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).not.toContainEqual(ajeno.cuerpo);
  });

  it('lo exportado se puede revisar para importarlo de nuevo', async () => {
    await cuenta.propietario.post(RUTA, datos());
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'fierros.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });

  it('cada acción exige su permiso', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['ganaderia.fierros.ver'],
    });
    const id = creado.cuerpo.id;

    const estados = [
      (await lector.get(RUTA)).estado,
      (await lector.post(RUTA, datos())).estado,
      (await lector.put(`${RUTA}/${id}`, datos())).estado,
      (await lector.delete(`${RUTA}/${id}`)).estado,
      (await lector.get(`${RUTA}/exportar`)).estado,
      (await lector.get(`${RUTA}/plantilla`)).estado,
    ];

    expect(estados).toEqual([200, 403, 403, 403, 403, 403]);
  });
});
