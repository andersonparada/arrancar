import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { DarDeAltaAnimalDeExcel, type FilaDeAnimalDeExcel } from './dar-de-alta-animal-de-excel.js';

type Dependencias = ConstructorParameters<typeof DarDeAltaAnimalDeExcel>[0];

describe('animal desde Excel', () => {
  it('si una fila falla, la siguiente vuelve a sembrar y a leer las razas (la siembra se deshizo con ella)', async () => {
    let siembras = 0;
    const altas: (string | null)[] = [];
    const dependencias = {
      sembrarRazas: { ejecutar: async () => void (siembras += 1) },
      razas: { listar: async () => [{ id: `raza-${siembras}`, nombre: 'Brahman', especie: 'bovino' }] },
      fierros: { listar: async () => [] },
      repositorio: {},
      darDeAlta: {
        registrar: async (_: unknown, { razaId }: { razaId: string | null }) => {
          altas.push(razaId);
          if (altas.length === 1) throw new Error('arete repetido');
        },
      },
    } as unknown as Dependencias;
    const caso = new DarDeAltaAnimalDeExcel(dependencias);
    const operador = operadorDePrueba();
    const fila = {
      razaNombre: 'Brahman',
      especie: 'bovino',
      areteDeLaMadre: null,
      areteDelPadre: null,
      fierroNombre: null,
    } as FilaDeAnimalDeExcel;

    await expect(caso.ejecutar(operador, fila)).rejects.toThrow('arete repetido');
    await caso.ejecutar(operador, fila);

    expect(altas).toEqual(['raza-1', 'raza-2']);
  });
});
