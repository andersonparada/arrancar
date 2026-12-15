import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { altaDePrueba } from '../../../pruebas/altas-de-prueba.js';
import { dependenciasDeAnimalesEnMemoria } from '../../../pruebas/dobles-de-animales.js';
import { PesosRecientesEnMemoria } from '../../../pruebas/dobles-de-pesos-recientes.js';
import { DarDeAltaAnimal } from './dar-de-alta-animal.js';
import { ListarAnimales } from './listar-animales.js';

const operador = operadorDePrueba();

async function escenario() {
  const pesos = new PesosRecientesEnMemoria();
  const { dependencias } = dependenciasDeAnimalesEnMemoria({ pesos });
  const alta = new DarDeAltaAnimal(dependencias);
  const { animal: pesada } = await alta.ejecutar(operador, altaDePrueba('A-1'));
  const { animal: sinPesar } = await alta.ejecutar(operador, altaDePrueba('A-2'));
  return { pesos, listar: new ListarAnimales(dependencias), pesada, sinPesar };
}

describe('listar animales con su último peso', () => {
  it('trae el último peso y la ganancia reciente de quien se ha pesado', async () => {
    const { pesos, listar, pesada } = await escenario();
    pesos.poner(pesada.id, [
      { fecha: '2026-10-01', pesoKg: 200 },
      { fecha: '2026-10-11', pesoKg: 209 },
    ]);

    const lista = await listar.ejecutar(operador);

    expect(lista.find((a) => a.id === pesada.id)).toMatchObject({
      ultimoPesoKg: '209.00',
      fechaDelUltimoPeso: '2026-10-11',
      gananciaDiariaKg: 0.9,
    });
  });

  it('deja todo nulo a quien nunca se ha pesado, y la ganancia nula con un solo pesaje', async () => {
    const { pesos, listar, pesada, sinPesar } = await escenario();
    pesos.poner(pesada.id, [{ fecha: '2026-10-01', pesoKg: 200 }]);

    const lista = await listar.ejecutar(operador);

    expect(lista.find((a) => a.id === sinPesar.id)).toMatchObject({
      ultimoPesoKg: null,
      fechaDelUltimoPeso: null,
      gananciaDiariaKg: null,
    });
    expect(lista.find((a) => a.id === pesada.id)).toMatchObject({ ultimoPesoKg: '200.00', gananciaDiariaKg: null });
  });
});
