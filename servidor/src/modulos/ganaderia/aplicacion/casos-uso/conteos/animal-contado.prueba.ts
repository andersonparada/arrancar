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
