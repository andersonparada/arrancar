import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/razas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;

const datos = (cambios: Record<string, unknown> = {}) => ({
  nombre: 'Raza de prueba',
  especie: 'bovino',
  activo: true,
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Razas', usuario: 'propietariorazas', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
});

describe('razas por API', () => {
  it('la primera vez que se lista se siembran las de bovinos y búfalos; después la empresa manda', async () => {
    const primera = (await otraCuenta.propietario.get(RUTA)).cuerpo as Array<{
      id: string;
      nombre: string;
      especie: string;
    }>;
    await otraCuenta.propietario.delete(`${RUTA}/${primera.find(({ nombre }) => nombre === 'Gyr')!.id}`);
    const despues = (await otraCuenta.propietario.get(RUTA)).cuerpo as Array<{ nombre: string }>;

    expect(primera.filter(({ especie }) => especie === 'bovino')).toHaveLength(12);
    expect(primera.filter(({ especie }) => especie === 'bubalino')).toHaveLength(3);
    expect(despues.map(({ nombre }) => nombre)).not.toContain('Gyr');
    expect(despues).toHaveLength(14);
  });

  it('se registran, se listan y se cambian', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(`${RUTA}/${id}`, datos({ nombre: 'Raza cambiada' }));

    expect(creado.estado).toBe(201);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(cambiado.cuerpo);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toContainEqual(cambiado.cuerpo);
  });

  it('el nombre no se repite dentro de la especie, pero sí en otra', async () => {
    await cuenta.propietario.post(RUTA, datos({ nombre: 'Mestiza' }));

    const repetida = await cuenta.propietario.post(RUTA, datos({ nombre: ' MESTIZA ' }));
    const enOtraEspecie = await cuenta.propietario.post(RUTA, datos({ nombre: 'Mestiza', especie: 'bubalino' }));

    expect(repetida.estado).toBe(409);
    expect(enOtraEspecie.estado).toBe(201);
  });

  it('una especie de la segunda fase se rechaza', async () => {
    const cerdos = await cuenta.propietario.post(RUTA, datos({ nombre: 'Duroc', especie: 'porcino' }));
    const inexistente = await cuenta.propietario.post(RUTA, datos({ especie: 'dragon' }));

    expect(cerdos.estado).toBe(400);
    expect(cerdos.cuerpo.error.codigo).toBe('especie_no_habilitada');
    expect(inexistente.estado).toBe(400);
  });

  it('se inactivan sin perder sus datos y se eliminan', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos({ nombre: 'Para borrar' }));
    const inactivo = await cuenta.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      datos({ nombre: 'Para borrar', activo: false }),
    );
    const eliminado = await cuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`);

    expect(inactivo.cuerpo).toEqual({ ...creado.cuerpo, activo: false });
    expect(eliminado.estado).toBe(204);
  });

  it('otra cuenta no las ve', async () => {
    const ajena = await otraCuenta.propietario.post(RUTA, datos({ nombre: 'Solo de la otra' }));

    expect((await cuenta.propietario.get(`${RUTA}/${ajena.cuerpo.id}`)).estado).toBe(404);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).not.toContainEqual(ajena.cuerpo);
  });

  it('lo exportado se puede revisar para importarlo de nuevo', async () => {
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    const revision = await cuenta.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=true`, {
      nombreArchivo: 'razas.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: exportado.cuerpo,
    });

    expect(exportado.estado).toBe(200);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });

  it('cada acción exige su permiso', async () => {
    const creada = await cuenta.propietario.post(RUTA, datos({ nombre: 'Con permisos' }));
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['ganaderia.razas.ver'],
    });
    const id = creada.cuerpo.id;

    const estados = [
      (await lector.get(RUTA)).estado,
      (await lector.post(RUTA, datos())).estado,
      (await lector.put(`${RUTA}/${id}`, datos())).estado,
      (await lector.delete(`${RUTA}/${id}`)).estado,
      (await lector.get(`${RUTA}/exportar`)).estado,
    ];

    expect(estados).toEqual([200, 403, 403, 403, 403]);
  });
});
