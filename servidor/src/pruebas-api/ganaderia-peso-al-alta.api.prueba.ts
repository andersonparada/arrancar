import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const ANIMALES = '/api/ganaderia/animales';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;
let contador = 0;

const alta = (cambios: Record<string, unknown> = {}) => ({
  arete: `PA${++contador}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'cria',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  fierroAjeno: 'Fierro X',
  ...cambios,
});

const nuevoAnimal = async (cambios: Record<string, unknown> = {}): Promise<string> => {
  const creado = await cuenta.propietario.post(ANIMALES, alta(cambios));
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
};

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'PesoAlta', usuario: 'propietariopesoalta', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'PA-1');
});

describe('el peso al alta por API', () => {
  it('crea el primer pesaje, y con él el animal todavía se puede eliminar', async () => {
    const animalId = await nuevoAnimal({ pesoAlAltaKg: '350', metodoDelPesoAlAlta: 'cinta' });

    const historial = await cuenta.propietario.get(`${ANIMALES}/${animalId}/pesos`);

    expect(historial.cuerpo.pesajes).toEqual([
      expect.objectContaining({ fecha: '2026-09-01', pesoKg: '350.00', metodo: 'cinta' }),
    ]);
    expect((await cuenta.propietario.delete(`${ANIMALES}/${animalId}`)).estado).toBe(204);
  });

  it('con un pesaje de otro día, el animal ya no se elimina ni cambia su fecha de alta', async () => {
    const animalId = await nuevoAnimal({ pesoAlAltaKg: '350' });
    await cuenta.propietario.post('/api/ganaderia/pesajes', {
      animalId,
      fecha: '2026-10-10',
      pesoKg: '360',
      metodo: 'bascula',
    });

    const eliminar = await cuenta.propietario.delete(`${ANIMALES}/${animalId}`);
    const edicion = { especie: 'bovino', sexo: 'hembra', categoria: 'vaca', fechaDeAlta: '2026-08-15' };
    const editar = await cuenta.propietario.put(`${ANIMALES}/${animalId}`, edicion);

    expect(eliminar.cuerpo.error.codigo).toBe('animal_con_historia');
    expect(editar.cuerpo.error.codigo).toBe('animal_con_historia');
    expect(editar.cuerpo.error.mensaje).toContain('pesajes');
  });

  it('con solo el peso del alta, la fecha de alta se corrige y el peso se va con ella', async () => {
    const animalId = await nuevoAnimal({ pesoAlAltaKg: '350' });
    const edicion = { especie: 'bovino', sexo: 'hembra', categoria: 'vaca', fechaDeAlta: '2026-08-15' };

    const editar = await cuenta.propietario.put(`${ANIMALES}/${animalId}`, edicion);
    const historial = await cuenta.propietario.get(`${ANIMALES}/${animalId}/pesos`);

    expect(editar.estado).toBe(200);
    expect(historial.cuerpo.pesajes).toEqual([expect.objectContaining({ fecha: '2026-08-15', pesoKg: '350.00' })]);
  });

  it('rechaza un peso al alta que no es mayor que cero', async () => {
    const respuesta = await cuenta.propietario.post(ANIMALES, alta({ pesoAlAltaKg: '0' }));

    expect(respuesta.cuerpo.error.codigo).toBe('pesaje_invalido');
  });
});
