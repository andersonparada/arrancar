import { describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { AnularVenta } from './anular-venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { DesligarDocumentoDeVenta, LigarDocumentoDeVenta } from './ligar-documento-de-venta.js';

const ID = '3f1c2a5e-8f0e-4c1a-9a61-0a6f5f2f7b11';
const SOLICITUD = { modulo: 'libro-de-ventas' as const, referencia: 'A-1', fecha: null };

/** Dobles que anotan lo primero que se hace: el candado tiene que ir antes que cualquier lectura. */
function conPasos() {
  const pasos: string[] = [];
  const anotar = (paso: string) => async () => {
    pasos.push(paso);
    return null;
  };
  const dobles = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    candado: { tomarExclusivo: anotar('exclusivo'), tomarCompartido: anotar('compartido') },
    repositorio: { buscar: anotar('lectura') },
  };
  return { pasos, dependencias: dobles as unknown as DependenciasDeVentas };
}

const operador = operadorDePrueba();

describe('el candado de los respaldos', () => {
  it.each([
    [
      'ligar',
      (d: DependenciasDeVentas) =>
        new LigarDocumentoDeVenta(d).ejecutar(operador, { ventaId: ID, solicitud: SOLICITUD }),
    ],
    ['desligar', (d: DependenciasDeVentas) => new DesligarDocumentoDeVenta(d).ejecutar(operador, ID)],
    [
      'anular la venta',
      (d: DependenciasDeVentas) =>
        new AnularVenta(d).ejecutar(operador, { ventaId: ID, solicitud: { motivo: 'Error' } }),
    ],
  ])('%s toma el exclusivo antes de leer', async (_nombre, operacion) => {
    const { pasos, dependencias } = conPasos();

    await expect(operacion(dependencias)).rejects.toThrow('La venta');

    expect(pasos).toEqual(['exclusivo', 'lectura']);
  });
});
