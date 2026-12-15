import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_CONTEOS as RUTA,
  abrirConteo,
  contarEnConteo,
  nuevoAnimalDeConteo,
  vacas,
} from './ganaderia-conteos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let finca: string;

const nuevoAnimal = (cambios: Record<string, unknown> = {}) => nuevoAnimalDeConteo(cuenta, finca, cambios);
const abrir = (cambios: Record<string, unknown> = {}) => abrirConteo(cuenta, finca, cambios);
const contar = (id: string, lineas: unknown[]) => contarEnConteo(cuenta.propietario, id, lineas);

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Conteos Permisos', usuario: 'propietarioconteosp', modulos });
  finca = await crearLocalidadDePrueba(cuenta.propietario, 'CNP-1');
});

describe('permisos y finca del conteo', () => {
  const permisosDeLocalidad = [
    'empresas.localidades.ver',
    'empresas.localidades.crear',
    'empresas.tipos-de-localidad.ver',
  ];

  it('sin permisos no se ve ni se cuenta, y el faltante pide además el de dar de baja', async () => {
    const sin = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Sin', apellidos: 'Conteos', permisos: [] });
    const contador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Contador',
      apellidos: 'Sinbajas',
      permisos: ['ganaderia.conteos.ver', 'ganaderia.conteos.crear', 'ganaderia.animales.ver'],
    });
    const perdido = await nuevoAnimal();
    const id = await abrir({ fecha: '2026-12-07' });
    await contar(id, [vacas(1)]);
    await cuenta.propietario.put(`${RUTA}/${id}/animales`, { animalIds: [] });
    await cuenta.propietario.post(`${RUTA}/${id}/cierre`);

    expect((await sin.get(RUTA)).estado).toBe(403);
    expect((await sin.post(RUTA, { localidadId: finca, fecha: '2026-12-10', responsable: 'X' })).estado).toBe(403);
    expect((await contador.post(`${RUTA}/${id}/anulacion`, { motivo: 'No tiene permiso' })).estado).toBe(403);
    expect((await contador.post(`${RUTA}/${id}/faltantes`, { animalId: perdido, tipo: 'robo' })).estado).toBe(403);
  });

  it('un usuario sin acceso a la finca no ve su conteo ni abre uno en ella', async () => {
    const otro = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Otro',
      apellidos: 'Deconteos',
      permisos: ['ganaderia.conteos.ver', 'ganaderia.conteos.crear', ...permisosDeLocalidad],
    });
    await crearLocalidadDePrueba(otro, 'CNT-AJENA');
    const id = await abrir({ fecha: '2026-12-06' });

    expect((await otro.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect((await otro.get(RUTA)).cuerpo).toEqual([]);
    expect((await otro.post(RUTA, { localidadId: finca, fecha: '2026-12-10', responsable: 'X' })).estado).toBe(404);
  });
});

describe('el conteo y el cierre de Ganadería', () => {
  it('no cierra ni anula un conteo cuya fecha cae dentro del cierre', async () => {
    const cerradoAntes = await abrir({ fecha: '2026-06-15' });
    await contar(cerradoAntes, [vacas(0)]);
    await cuenta.propietario.post(`${RUTA}/${cerradoAntes}/cierre`);
    const sinCerrar = await abrir({ fecha: '2026-06-20' });
    await contar(sinCerrar, [vacas(0)]);
    expect((await cuenta.propietario.post('/api/ganaderia/cierre/cerrar', { fecha: '2026-06-30' })).estado).toBe(200);

    const alCerrar = await cuenta.propietario.post(`${RUTA}/${sinCerrar}/cierre`);
    const alAnular = await cuenta.propietario.post(`${RUTA}/${cerradoAntes}/anulacion`, {
      motivo: 'Corregir el conteo',
    });

    expect(alCerrar.cuerpo.error.codigo).toBe('periodo_cerrado_en_ganaderia');
    expect(alAnular.cuerpo.error.codigo).toBe('periodo_cerrado_en_ganaderia');
    const reabierto = await cuenta.propietario.post('/api/ganaderia/cierre/reabrir', {
      fecha: '2026-03-31',
      motivo: 'Corregir un conteo mal hecho',
    });
    expect(reabierto.estado).toBe(200);
  });
});
