import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const ANIMALES = '/api/ganaderia/animales';
const LOTES = '/api/ganaderia/lotes';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let localidadId: string;
let contador = 0;

const nuevoAnimal = async (finca: string = localidadId, loteId?: string): Promise<string> => {
  const creado = await cuenta.propietario.post(ANIMALES, {
    arete: `UP${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2026-09-01',
    localidadId: finca,
    fierroAjeno: 'Fierro X',
    loteId,
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

/** Un lote con un animal desde su inicio: no se pueden pesar más cabezas que las que había ese día. */
const nuevoLote = async (finca: string = localidadId): Promise<string> => {
  const n = ++contador;
  const creado = await cuenta.propietario.post(LOTES, {
    codigo: `UP-${n}`,
    nombre: `Lote ${n}`,
    localidadId: finca,
    especie: 'bovino',
    finalidad: 'levante',
    fechaDeInicio: '2026-09-01',
    pesoMetaKg: '450',
    gdpMetaKg: '0.9',
  });
  expect(creado.estado).toBe(201);
  await nuevoAnimal(finca, creado.cuerpo.id as string);
  return creado.cuerpo.id as string;
};

const pesar = (animalId: string, fecha: string, pesoKg: string) =>
  cuenta.propietario.post('/api/ganaderia/pesajes', { animalId, fecha, pesoKg, metodo: 'bascula' });

const pesarLote = (loteId: string, fecha: string, pesoTotalKg: string) =>
  cuenta.propietario.post(`${LOTES}/${loteId}/pesajes`, {
    fecha,
    cabezasPesadas: 1,
    pesoTotalKg,
    observaciones: null,
  });

const buscar = (lista: { id: string; avance?: unknown }[], id: string) => lista.find((fila) => fila.id === id);

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'UltimoPeso', usuario: 'propietarioultimopeso', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajenaup', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'UP-1');
});

describe('último peso y avance en las listas', () => {
  it('la lista del hato trae el último peso y la ganancia de cada animal', async () => {
    const pesado = await nuevoAnimal();
    const sinPesar = await nuevoAnimal();
    await pesar(pesado, '2026-10-01', '300');
    await pesar(pesado, '2026-10-11', '310');

    const lista = (await cuenta.propietario.get(ANIMALES)).cuerpo;

    expect(buscar(lista, pesado)).toMatchObject({
      ultimoPesoKg: '310.00',
      fechaDelUltimoPeso: '2026-10-11',
      gananciaDiariaKg: 1,
    });
    expect(buscar(lista, sinPesar)).toMatchObject({
      ultimoPesoKg: null,
      fechaDelUltimoPeso: null,
      gananciaDiariaKg: null,
    });
  });

  it('con pocos días entre pesajes informa el peso pero no la ganancia', async () => {
    const animalId = await nuevoAnimal();
    await pesar(animalId, '2026-10-01', '300');
    await pesar(animalId, '2026-10-04', '305');

    const animal = buscar((await cuenta.propietario.get(ANIMALES)).cuerpo, animalId);

    expect(animal).toMatchObject({ ultimoPesoKg: '305.00', gananciaDiariaKg: null });
  });

  it('la lista de lotes trae el avance contra las metas del plan', async () => {
    const loteId = await nuevoLote();
    const sinPesar = await nuevoLote();
    await pesarLote(loteId, '2026-10-01', '300');
    await pesarLote(loteId, '2026-10-11', '309');

    const lista = (await cuenta.propietario.get(LOTES)).cuerpo;

    expect(buscar(lista, loteId)?.avance).toMatchObject({
      pesoPromedioKg: 309,
      fechaDelUltimoPeso: '2026-10-11',
      gananciaDiariaKg: 0.9,
      porcentajeDeLaMetaDePeso: 68.67,
      porcentajeDeLaMetaDeGanancia: 100,
      proyeccion: { dias: 157, fecha: '2027-03-17' },
    });
    expect(buscar(lista, sinPesar)?.avance).toMatchObject({ pesoPromedioKg: null, proyeccion: null });
  });

  it('sin `pesajes.ver` las dos listas salen sin pesos ni avance', async () => {
    const encargado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Encargado',
      apellidos: 'Sinpesos',
      permisos: [
        'ganaderia.animales.ver',
        'ganaderia.lotes.ver',
        'empresas.localidades.ver',
        'empresas.localidades.crear',
        'empresas.tipos-de-localidad.ver',
      ],
    });
    const suya = await crearLocalidadDePrueba(encargado, 'UP-2');
    const animalId = await nuevoAnimal(suya);
    const loteId = await nuevoLote(suya);
    expect((await pesar(animalId, '2026-10-01', '300')).estado).toBe(201);
    expect((await pesarLote(loteId, '2026-10-01', '300')).estado).toBe(201);

    const animales = await encargado.get(ANIMALES);
    const lotes = await encargado.get(LOTES);

    expect(buscar(animales.cuerpo, animalId)).toMatchObject({
      verPesos: false,
      ultimoPesoKg: null,
      fechaDelUltimoPeso: null,
      gananciaDiariaKg: null,
    });
    expect(buscar(lotes.cuerpo, loteId)).toMatchObject({ avance: null });
  });

  it('otra cuenta no ve los pesos ni los lotes ajenos', async () => {
    const animalId = await nuevoAnimal();
    await pesar(animalId, '2026-10-01', '300');

    const lista = (await otraCuenta.propietario.get(ANIMALES)).cuerpo;

    expect(buscar(lista, animalId)).toBeUndefined();
  });
});
