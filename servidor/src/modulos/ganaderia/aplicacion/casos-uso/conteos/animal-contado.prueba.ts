import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ConteoCerrado } from '../../../dominio/errores-de-conteos.js';
import { apertura, escenario, linea, operador, type Escenario } from '../../../pruebas/escenario-de-conteos.js';

let e: Escenario;
let conteoId: string;

beforeEach(async () => {
  e = await escenario();
  conteoId = (await e.abrir.ejecutar(operador, apertura())).id;
});

describe('anotar y quitar un animal visto', () => {
  it('anota uno por uno, sin repetir, y conserva los demás', async () => {
    const a1 = await e.darDeAlta('A-1');
    const a2 = await e.darDeAlta('A-2');
    await e.anotarAnimal.ejecutar(operador, { conteoId, animalId: a1 });
    await e.anotarAnimal.ejecutar(operador, { conteoId, animalId: a2 });
    const repetido = await e.anotarAnimal.ejecutar(operador, { conteoId, animalId: a1 });
    expect(repetido.animalesContados).toBe(2);
  });

  it('quita uno y quitar uno que no estaba no hace nada', async () => {
    const a1 = await e.darDeAlta('A-1');
    const a2 = await e.darDeAlta('A-2');
    await e.anotarAnimal.ejecutar(operador, { conteoId, animalId: a1 });
    await e.anotarAnimal.ejecutar(operador, { conteoId, animalId: a2 });
    expect((await e.quitarAnimal.ejecutar(operador, { conteoId, animalId: a1 })).animalesContados).toBe(1);
    expect((await e.quitarAnimal.ejecutar(operador, { conteoId, animalId: a1 })).animalesContados).toBe(1);
  });

  it('rechaza un animal que no se ve y un conteo ya cerrado', async () => {
    const a1 = await e.darDeAlta('A-1');
    await expect(e.anotarAnimal.ejecutar(operador, { conteoId, animalId: crypto.randomUUID() })).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await e.lineas.ejecutar(operador, { conteoId, solicitud: { lineas: [linea()] } });
    await e.cerrar.ejecutar(operador, conteoId);
    await expect(e.anotarAnimal.ejecutar(operador, { conteoId, animalId: a1 })).rejects.toThrow(ConteoCerrado);
    await expect(e.quitarAnimal.ejecutar(operador, { conteoId, animalId: a1 })).rejects.toThrow(ConteoCerrado);
  });
});

describe('leer los animales vistos', () => {
  const potrero = 'potrero-1';
  const delHato = (animalId: string, arete: string) => ({
    animalId,
    arete,
    diio: null,
    nombre: null,
    especie: 'bovino' as const,
    categoria: 'vaca',
    propiedad: 'propio' as const,
    parcelaId: potrero,
  });

  it('devuelve solo los vistos, con su categoría y potrero, y los cortes del hato sin cantidades', async () => {
    const a1 = await e.darDeAlta('A-1');
    const a2 = await e.darDeAlta('A-2');
    e.hato.animales = [delHato(a1, 'A-1'), delHato(a2, 'A-2')];
    e.hato.filas = [
      { especie: 'bovino', categoria: 'vaca', propiedad: 'propio', parcelaId: potrero, loteId: null, cabezas: 2 },
      { especie: 'bovino', categoria: 'vaca', propiedad: 'propio', parcelaId: null, loteId: null, cabezas: 5 },
    ];
    await e.anotarAnimal.ejecutar(operador, { conteoId, animalId: a1 });

    const lectura = await e.animalesVistos.ejecutar(operador, conteoId);

    expect(lectura.vistos).toEqual([delHato(a1, 'A-1')]);
    expect(lectura.cortesDelSistema).toHaveLength(2);
    expect(lectura.cortesDelSistema[0]).not.toHaveProperty('cabezas');
  });

  it('sin vistos devuelve la lista vacía y rechaza un conteo que no se ve', async () => {
    expect((await e.animalesVistos.ejecutar(operador, conteoId)).vistos).toEqual([]);
    await expect(e.animalesVistos.ejecutar(operador, crypto.randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });
});
