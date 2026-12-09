import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { enTransaccionSegura } from '../modulos/core/compartido/pruebas/en-transaccion-segura.js';
import '../modulos/core/contratos/ganaderia.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  crearLocalidadDePrueba,
  cuerpoDeMedicion,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const RUTA = '/api/ganaderia/potreros';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let encargado: ClienteApi;
let lector: ClienteApi;
let localidadDelPropietario: string;
let localidadDelEncargado: string;
let localidadDelLector: string;
let tipoId: string;
let contador = 0;

const nuevaParcela = async (localidadId: string, cambios: Record<string, unknown> = {}) => {
  const n = ++contador;
  const cuerpo = cuerpoDeParcela({ localidadId, tipoId }, { codigo: `PO-${n}`, nombre: `Potrero ${n}`, ...cambios });
  const creada = await cuenta.propietario.post('/api/parcelas/parcelas', cuerpo);
  expect(creada.estado).toBe(201);
  return creada.cuerpo.id as string;
};

const animal = (localidadId: string, parcelaId: string, cambios: Record<string, unknown> = {}) => ({
  arete: `PO${++contador}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'cria',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  parcelaId,
  ...cambios,
});

const datos = (cambios: Record<string, unknown> = {}) => ({
  tipoDePasto: 'Brachiaria',
  fuenteDeAgua: 'Pozo',
  capacidadUa: '12.50',
  diasDeDescanso: 30,
  observaciones: null,
  ...cambios,
});

const permisosDe = (acciones: string[]) => [
  ...acciones.map((accion) => `ganaderia.potreros.${accion}`),
  'empresas.localidades.ver',
  'empresas.localidades.crear',
  'empresas.tipos-de-localidad.ver',
];

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Potreros', usuario: 'propietariopotreros', modulos });
  const usuario = { nombres: 'Encargado', apellidos: 'Depotreros', permisos: permisosDe(['ver', 'editar']) };
  encargado = await crearUsuarioConPermisos(entorno, cuenta, usuario);
  lector = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Lector',
    apellidos: 'Depotreros',
    permisos: permisosDe(['ver']),
  });
  localidadDelPropietario = await crearLocalidadDePrueba(cuenta.propietario, 'POT-1');
  localidadDelEncargado = await crearLocalidadDePrueba(encargado, 'POT-2');
  localidadDelLector = await crearLocalidadDePrueba(lector, 'POT-3');
  tipoId = await tipoDeParcelaDePrueba(cuenta.propietario);
});

describe('potreros por API', () => {
  it('una parcela sin datos ganaderos ya aparece; al editarlos se guardan y se ven en la lista y la ficha', async () => {
    const parcelaId = await nuevaParcela(localidadDelPropietario);
    const antes = (await cuenta.propietario.get(`${RUTA}/${parcelaId}`)).cuerpo;

    const guardado = await cuenta.propietario.put(`${RUTA}/${parcelaId}`, datos());
    const otraVez = await cuenta.propietario.put(`${RUTA}/${parcelaId}`, datos({ diasDeDescanso: 45 }));

    expect(antes).toMatchObject({ parcelaId, tipoDePasto: null, cabezas: 0, cargaUaPorHa: null });
    expect(guardado.estado).toBe(200);
    expect(guardado.cuerpo).toMatchObject({ tipoDePasto: 'Brachiaria', capacidadUa: '12.50', diasDeDescanso: 30 });
    expect(otraVez.cuerpo.diasDeDescanso).toBe(45);
    const lista = (await cuenta.propietario.get(RUTA)).cuerpo as Array<{ parcelaId: string; diasDeDescanso: number }>;
    expect(lista.find((potrero) => potrero.parcelaId === parcelaId)?.diasDeDescanso).toBe(45);
  });

  it('rechaza capacidad cero, descanso fuera de rango y campos de más', async () => {
    const parcelaId = await nuevaParcela(localidadDelPropietario);
    const malos = [datos({ capacidadUa: '0' }), datos({ diasDeDescanso: 400 }), datos({ otro: 'x' })];

    for (const cuerpo of malos) expect((await cuenta.propietario.put(`${RUTA}/${parcelaId}`, cuerpo)).estado).toBe(400);
  });

  it('la carga cuenta vacas y toros por su peso típico y la superficie útil de la parcela', async () => {
    const medicion = cuerpoDeMedicion({ cantidadUtil: '1.5' });
    const parcelaId = await nuevaParcela(localidadDelPropietario, { medicion });
    await cuenta.propietario.post('/api/ganaderia/animales', animal(localidadDelPropietario, parcelaId));
    const toro = animal(localidadDelPropietario, parcelaId, { sexo: 'macho', categoria: 'toro' });
    await cuenta.propietario.post('/api/ganaderia/animales', toro);

    const potrero = (await cuenta.propietario.get(`${RUTA}/${parcelaId}`)).cuerpo;

    expect(potrero).toMatchObject({ cabezas: 2, unidadesAnimal: 2.33, superficieUtilM2: '10481.06' });
    expect(potrero.cargaUaPorHa).toBeCloseTo(2.22, 2);
  });

  it('la carga usa el peso del último pesaje de cada animal y el típico de los que nunca se pesaron', async () => {
    const parcelaId = await nuevaParcela(localidadDelPropietario);
    const pesada = await cuenta.propietario.post(
      '/api/ganaderia/animales',
      animal(localidadDelPropietario, parcelaId, { pesoAlAltaKg: '900', metodoDelPesoAlAlta: 'bascula' }),
    );
    await cuenta.propietario.post('/api/ganaderia/animales', animal(localidadDelPropietario, parcelaId));
    const carga = async () => (await cuenta.propietario.get(`${RUTA}/${parcelaId}`)).cuerpo.unidadesAnimal;

    expect(await carga()).toBe(3);
    const pesaje = { animalId: pesada.cuerpo.animal.id, fecha: '2026-10-01', pesoKg: '450', metodo: 'bascula' };
    await cuenta.propietario.post('/api/ganaderia/pesajes', pesaje);
    expect(await carga()).toBe(2);
  });

  it('la orden animales_en_parcela responde por fecha: antes del alta no había nadie', async () => {
    const parcelaId = await nuevaParcela(localidadDelPropietario);
    await cuenta.propietario.post('/api/ganaderia/animales', animal(localidadDelPropietario, parcelaId));
    const operador: Operador = {
      ...(await operadorDeLaCuenta(cuenta)),
      recursosAlcanceTotal: ['empresas.localidades'],
    };
    const preguntar = (fecha: string) =>
      enTransaccionSegura(operador, () =>
        mediador.enviar(operador, 'ganaderia.animales_en_parcela', { parcelaId, fecha }),
      );

    expect(await preguntar('2026-08-31')).toEqual({ cabezas: 0, unidadesAnimal: 0 });
    expect(await preguntar('2026-10-01')).toEqual({ cabezas: 1, unidadesAnimal: 1 });
  });

  it('una parcela con animales no se inactiva ni se elimina; una vacía, sí', async () => {
    const ocupada = await nuevaParcela(localidadDelPropietario);
    const vacia = await nuevaParcela(localidadDelPropietario);
    await cuenta.propietario.post('/api/ganaderia/animales', animal(localidadDelPropietario, ocupada));

    const inactivar = await cuenta.propietario.post(`/api/parcelas/parcelas/${ocupada}/inactivar`, {});
    const eliminar = await cuenta.propietario.delete(`/api/parcelas/parcelas/${ocupada}`);
    const eliminarVacia = await cuenta.propietario.delete(`/api/parcelas/parcelas/${vacia}`);

    expect(inactivar.estado).toBe(422);
    expect(inactivar.cuerpo.error.codigo).toBe('parcela_con_animales');
    expect(eliminar.estado).toBe(422);
    expect(eliminar.cuerpo.error.codigo).toBe('parcela_con_historia_ganadera');
    expect(eliminarVacia.estado).toBe(204);
  });

  it('al eliminar una parcela se van con ella sus datos de potrero', async () => {
    const parcelaId = await nuevaParcela(localidadDelPropietario);
    await cuenta.propietario.put(`${RUTA}/${parcelaId}`, datos());

    await cuenta.propietario.delete(`/api/parcelas/parcelas/${parcelaId}`);

    expect((await cuenta.propietario.get(`${RUTA}/${parcelaId}`)).estado).toBe(404);
  });

  it('cada permiso vale por su acción: ver no edita ni exporta', async () => {
    const parcelaId = await nuevaParcela(localidadDelLector);

    expect((await lector.get(`${RUTA}/${parcelaId}`)).estado).toBe(200);
    expect((await lector.put(`${RUTA}/${parcelaId}`, datos())).estado).toBe(403);
    expect((await lector.get(`${RUTA}/exportar`)).estado).toBe(403);
    expect((await cuenta.propietario.put(`${RUTA}/${parcelaId}`, datos())).estado).toBe(200);
  });

  it('un usuario solo ve y edita los potreros de las fincas que ve', async () => {
    const ajena = await nuevaParcela(localidadDelPropietario);
    const propia = await nuevaParcela(localidadDelEncargado);

    const lista = (await encargado.get(RUTA)).cuerpo as Array<{ parcelaId: string }>;
    const ids = lista.map(({ parcelaId }) => parcelaId);

    expect(ids).toContain(propia);
    expect(ids).not.toContain(ajena);
    expect((await encargado.get(`${RUTA}/${ajena}`)).estado).toBe(404);
    expect((await encargado.put(`${RUTA}/${ajena}`, datos())).estado).toBe(404);
  });

  it('exporta a Excel con permiso', async () => {
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    expect(exportado.estado).toBe(200);
  });
});
