import { describe, expect, it } from 'vitest';
import type { PendienteDeDestajo } from '../../pendientes-de-destajo.js';
import type { ContextoDelArreglo } from './arreglos-de-dia-comun.js';
import { ArreglosDeDestajo } from './arreglos-de-destajo.js';

const sinEscribir = () => Promise.reject(new Error('No debía escribir nada.'));
const arreglos = new ArreglosDeDestajo(
  { anular: sinEscribir, anotar: sinEscribir, corregir: sinEscribir } as never,
  {} as never,
  {} as never,
);

const dia = (origen: string): PendienteDeDestajo =>
  ({
    nombre: 'Ana',
    montosSinResponder: [],
    conRecargo: [],
    anotado: [{ novedadId: 'n', clase: 'unidades', unidad: 'caja', cantidad: '40', conceptoId: 'c', origen }],
  }) as unknown as PendienteDeDestajo;

describe('unidades que se anotaron en otra parte', () => {
  it.each([
    ['dia_de_cuadrilla', 'El día de la cuadrilla'],
    ['cuadrilla', 'la jornada de cuadrilla'],
  ])('lo de %s se corrige donde se anotó: no se reparte desde la planilla', async (origen, donde) => {
    const reparto = arreglos.repartirLaTarde(dia(origen), { cantidad: '20', horas: '4' }, {} as ContextoDelArreglo);

    await expect(reparto).rejects.toThrow(`se anotaron desde ${donde}`);
  });
});
