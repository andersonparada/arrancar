import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { AreaSembradaEntreDivisiones, AreaSembradaMayorQueUtil } from '../dominio/errores-de-ciclos.js';
import { TierraSembrada, type NodoDeRama, type OcupacionEnLaRama } from '../dominio/tierra-sembrada.js';
import { exigirQueQuepaEnLaRama } from './exigir-que-quepa-en-la-rama.js';

const operador = operadorDePrueba();
const superficies = { paraMostrar: async (_operador: unknown, centesimas: number) => `${centesimas} u` };
const nodo = (parcelaId: string, madreId: string | null, utilCentesimas: number | null): NodoDeRama => ({
  parcelaId,
  madreId,
  codigo: parcelaId,
  nombre: parcelaId,
  utilCentesimas,
});
const ocupa = (parcelaId: string, areaCentesimas: number): OcupacionEnLaRama => ({
  parcelaId,
  areaCentesimas,
  cicloId: `ciclo-${parcelaId}`,
  desde: '2026-05-01',
  hasta: null,
  asociado: false,
});

function exigir(tierra: TierraSembrada, parcelas: Array<{ parcelaId: string; areaCentesimas: number }>) {
  const siembra = { cicloId: null, rango: { desde: '2026-05-01', hasta: null }, parcelas };
  return exigirQueQuepaEnLaRama(superficies, operador, { tierra, siembra, parcelaId: parcelas[0]!.parcelaId });
}

const fallo = (promesa: Promise<void>) => promesa.then(() => null).catch((error: Error) => error);

describe('que quepa en la parcela y en sus ancestros', () => {
  const arbol = [nodo('El Rosario', null, 100), nodo('Sección 1', 'El Rosario', 50)];

  it('el ancestro que se pasa se nombra en la unidad de la empresa', async () => {
    const tierra = new TierraSembrada(arbol, [ocupa('El Rosario', 90)]);

    const error = await fallo(exigir(tierra, [{ parcelaId: 'Sección 1', areaCentesimas: 15 }]));

    expect(error).toBeInstanceOf(AreaSembradaEntreDivisiones);
    expect(error?.message).toBe(
      'Con esta siembra, El Rosario tendría 105 u sembradas entre todas sus divisiones, y solo mide 100 u.',
    );
  });

  it('suma juntas las parcelas de la misma siembra', async () => {
    const tierra = new TierraSembrada(arbol);
    const parcelas = [
      { parcelaId: 'El Rosario', areaCentesimas: 60 },
      { parcelaId: 'Sección 1', areaCentesimas: 50 },
    ];

    await expect(exigir(tierra, parcelas)).rejects.toThrow(AreaSembradaEntreDivisiones);
  });

  it('una parcela sin divisiones conserva su error de siempre, y un ancestro sin medir no limita', async () => {
    const sola = new TierraSembrada([nodo('P-1', null, 100)], [ocupa('P-1', 60)]);
    const sinMedir = new TierraSembrada(
      [nodo('El Rosario', null, null), nodo('Sección 1', 'El Rosario', 50)],
      [ocupa('El Rosario', 900)],
    );

    const error = await fallo(exigir(sola, [{ parcelaId: 'P-1', areaCentesimas: 50 }]));

    expect(error).not.toBeInstanceOf(AreaSembradaEntreDivisiones);
    expect(error).toBeInstanceOf(AreaSembradaMayorQueUtil);
    expect(error?.message).toBe('El área sembrada en la parcela P-1 (1.10 m²) pasa de su superficie útil (1.00 m²).');
    await expect(exigir(sinMedir, [{ parcelaId: 'Sección 1', areaCentesimas: 50 }])).resolves.toBeUndefined();
  });
});
