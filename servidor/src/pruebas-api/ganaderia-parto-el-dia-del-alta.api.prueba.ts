import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const PARTOS = '/api/ganaderia/partos';
const ANIMALES = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;
let contador = 0;

const nuevoAnimal = async (): Promise<string> => {
  const creado = await cuenta.propietario.post(ANIMALES, {
    arete: `MD${++contador}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'leche',
    categoria: 'novilla',
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2026-10-10',
    localidadId,
    fierroAjeno: 'Fierro X',
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

const parto = (madreId: string) => ({
  madreId,
  fecha: '2026-10-10',
  tipo: 'normal',
  crias: [{ sexo: 'hembra', arete: `CM${++contador}`, pesoAlNacerKg: '32' }],
});

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Parto del alta', usuario: 'propietariopartoalta', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'ALT-1');
});

describe('el parto el mismo día del alta', () => {
  const reclasificar = (animalId: string, motivo: string) =>
    cuenta.propietario.post(`${ANIMALES}/${animalId}/reclasificaciones`, {
      categoria: 'vaca',
      proposito: 'leche',
      fecha: '2026-10-10',
      motivo,
    });
  const historiaDe = (animalId: string) =>
    comoPropietario<{ categoria: string; motivo: string; hasta: string | null }>(
      'select categoria, motivo, hasta from ganaderia.categorias_de_animales where animal_id = $1',
      [animalId],
    );

  it('corrige la categoría del alta sin abrir otra', async () => {
    const madre = await nuevoAnimal();
    expect((await cuenta.propietario.post(PARTOS, parto(madre))).estado).toBe(201);

    const respuesta = await reclasificar(madre, 'primer_parto');

    expect(respuesta.estado).toBe(200);
    expect(await historiaDe(madre)).toEqual([{ categoria: 'vaca', motivo: 'alta', hasta: null }]);
  });

  it('sin parto ese día, o con otro motivo, sigue pidiendo una fecha posterior', async () => {
    const sinParto = await nuevoAnimal();
    const conParto = await nuevoAnimal();
    await cuenta.propietario.post(PARTOS, parto(conParto));

    const rechazos = [await reclasificar(sinParto, 'primer_parto'), await reclasificar(conParto, 'manual')];

    expect(rechazos.map(({ cuerpo }) => cuerpo.error.codigo)).toEqual([
      'fecha_anterior_a_la_vigente',
      'fecha_anterior_a_la_vigente',
    ]);
  });
});
