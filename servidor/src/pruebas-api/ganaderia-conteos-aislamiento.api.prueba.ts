import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../modulos/core/compartido/pruebas/en-transaccion-segura.js';
import type { ClienteApi } from './soporte/cliente-api.js';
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
let encargado: ClienteApi;
let contexto: { empresaId: string; cuentaId: string; usuarioId: string; recursosAlcanceTotal: string[] };
let fincaPropia: string;
let fincaAjena: string;
let conteoPropio: string;
let conteoAjeno: string;
let animalPropio: string;

const rechazo = async (promesa: Promise<unknown>): Promise<string> => {
  try {
    await promesa;
  } catch (error) {
    return ((error as { cause?: Error }).cause ?? (error as Error)).message;
  }
  return 'no se rechazó';
};

const comoEncargado = <T>(consulta: (ejecutar: (texto: string) => Promise<unknown[]>) => Promise<T>) =>
  enTransaccionSegura(contexto, (tx) => consulta(async (texto) => (await tx.execute(sql.raw(texto))).rows));

const TABLAS = [
  {
    tabla: 'lineas_de_conteo',
    campos: (conteoId: string, localidadId: string) =>
      `(empresa_id, conteo_id, localidad_id, especie, categoria, propiedad, cabezas_contadas) values ('${cuenta.empresaId}', '${conteoId}', '${localidadId}', 'bovino', 'vaca', 'propio', 1)`,
  },
  {
    tabla: 'animales_contados',
    campos: (conteoId: string) =>
      `(empresa_id, conteo_id, animal_id) values ('${cuenta.empresaId}', '${conteoId}', '${animalPropio}')`,
  },
];

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'AisConteos', usuario: 'propietarioaisconteos', modulos });
  const permisos = [
    'ganaderia.conteos.ver',
    'ganaderia.conteos.crear',
    'ganaderia.animales.ver',
    'empresas.localidades.ver',
    'empresas.localidades.crear',
    'empresas.tipos-de-localidad.ver',
  ];
  encargado = await crearUsuarioConPermisos(entorno, cuenta, { nombres: 'Enc', apellidos: 'Contador', permisos });
  const usuarioId = (await encargado.get('/api/sesion')).cuerpo.usuario.id as string;
  contexto = { empresaId: cuenta.empresaId, cuentaId: cuenta.cuentaId, usuarioId, recursosAlcanceTotal: [] };
  fincaPropia = await crearLocalidadDePrueba(encargado, 'AC-1');
  fincaAjena = await crearLocalidadDePrueba(cuenta.propietario, 'AC-2');
  animalPropio = await nuevoAnimalDeConteo(cuenta, fincaPropia);
  conteoPropio = await abrirConteo(cuenta, fincaPropia);
  conteoAjeno = await abrirConteo(cuenta, fincaAjena);
  for (const id of [conteoPropio, conteoAjeno]) {
    await contarEnConteo(cuenta.propietario, id, [vacas(1)]);
  }
  await cuenta.propietario.put(`${RUTA}/${conteoPropio}/animales/${animalPropio}`);
});

describe.each(TABLAS)('aislamiento por finca en $tabla', ({ tabla, campos }) => {
  it('lee solo las filas del conteo de su finca', async () => {
    await comoEncargado(async (ejecutar) => {
      const ajenas = await ejecutar(`select 1 from ganaderia.${tabla} where conteo_id = '${conteoAjeno}'`);
      const propias = await ejecutar(`select 1 from ganaderia.${tabla} where conteo_id = '${conteoPropio}'`);
      expect(ajenas).toHaveLength(0);
      expect(propias).not.toHaveLength(0);
    });
  });

  it('no cambia ni borra las filas del conteo de otra finca', async () => {
    const cambiadas = await comoEncargado((ejecutar) =>
      ejecutar(
        `update ganaderia.${tabla} set actualizado_por = actualizado_por where conteo_id = '${conteoAjeno}' returning id`,
      ),
    );
    const borradas = await comoEncargado((ejecutar) =>
      ejecutar(`delete from ganaderia.${tabla} where conteo_id = '${conteoAjeno}' returning id`),
    );
    expect(cambiadas).toHaveLength(0);
    expect(borradas).toHaveLength(0);
  });

  it('no inserta con el conteo de otra finca', async () => {
    const insertar = `insert into ganaderia.${tabla} ${campos(conteoAjeno, fincaAjena)}`;
    expect(await rechazo(comoEncargado((ejecutar) => ejecutar(insertar)))).toMatch(/row-level security/);
  });
});

describe('la API de conteos respeta la finca del encargado', () => {
  it('no ve el conteo de otra finca ni le anota animales', async () => {
    expect((await encargado.get(`${RUTA}/${conteoAjeno}`)).estado).toBe(404);
    expect((await encargado.put(`${RUTA}/${conteoAjeno}/animales/${animalPropio}`)).estado).toBe(404);
  });

  it('la foto del sistema es la misma cierre quien cierre, aunque los animales ya estén en otra finca', async () => {
    const finca = await crearLocalidadDePrueba(encargado, 'AC-3');
    await nuevoAnimalDeConteo(cuenta, finca);
    const trasladados = [await nuevoAnimalDeConteo(cuenta, finca), await nuevoAnimalDeConteo(cuenta, finca)];
    const traslado = { fecha: '2026-12-12', animalIds: trasladados, localidadDeDestinoId: fincaAjena };
    expect((await cuenta.propietario.post('/api/ganaderia/traslados', traslado)).estado).toBe(201);
    const conteoDelEncargado = await abrirConteo(cuenta, finca, { fecha: '2026-12-10' });
    const conteoDelPropietario = await abrirConteo(cuenta, finca, { fecha: '2026-12-10' });
    await contarEnConteo(cuenta.propietario, conteoDelEncargado, [vacas(3)]);
    await contarEnConteo(cuenta.propietario, conteoDelPropietario, [vacas(3)]);

    const delEncargado = await encargado.post(`${RUTA}/${conteoDelEncargado}/cierre`);
    const delPropietario = await cuenta.propietario.post(`${RUTA}/${conteoDelPropietario}/cierre`);

    expect([delEncargado.estado, delPropietario.estado]).toEqual([200, 200]);
    expect(delEncargado.cuerpo.lineas[0]).toMatchObject({ cabezasEnSistema: 3, clase: 'cuadra' });
    expect(delEncargado.cuerpo.lineas).toEqual(delPropietario.cuerpo.lineas);
  });
});
