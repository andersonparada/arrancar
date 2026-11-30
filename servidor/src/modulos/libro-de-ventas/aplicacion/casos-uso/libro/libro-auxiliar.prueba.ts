import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { NOTA_DEL_LIBRO_UNICO } from '../../../dominio/libro/tipo-de-libro.js';
import {
  ConsultasDelLibroEnMemoria,
  documentoDelLibro,
  GeneradorDePdfEnMemoria,
  IdentidadEnMemoria,
} from '../../../pruebas/dobles-del-libro.soporte.js';
import { HistorialFiscalEnMemoria } from '../../../pruebas/vecinos-de-ventas-en-memoria.soporte.js';
import { GenerarBorradorDelLibro } from './consultas-de-emisiones.js';

const operador = operadorDePrueba();

let consultas: ConsultasDelLibroEnMemoria;
let generador: GeneradorDePdfEnMemoria;

beforeEach(() => {
  consultas = new ConsultasDelLibroEnMemoria();
  generador = new GeneradorDePdfEnMemoria();
});

const borrador = () =>
  new GenerarBorradorDelLibro({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    consultas,
    identidad: new IdentidadEnMemoria(),
    historial: new HistorialFiscalEnMemoria(),
    generador,
  });

describe('el PDF auxiliar del libro de ventas (VC-P25 c)', () => {
  it.each([
    ['primario_pecuario', null],
    ['pequeno_contribuyente', NOTA_DEL_LIBRO_UNICO],
  ] as const)('%s sale sin folios y con su nota', async (regimen, nota) => {
    consultas.documentos = [documentoDelLibro({ regimenIvaDeLaEmpresa: regimen })];

    const pdf = await borrador().ejecutar(operador, '2026-11');

    expect(pdf.auxiliar).toBe(true);
    expect(generador.pedidos[0]).toMatchObject({ auxiliar: true, primerFolio: null, nota });
  });

  it('el régimen general no es auxiliar: es el borrador del libro foliado', async () => {
    consultas.documentos = [documentoDelLibro()];

    const pdf = await borrador().ejecutar(operador, '2026-11');

    expect(pdf.auxiliar).toBe(false);
    expect(generador.pedidos[0]).toMatchObject({ auxiliar: false, nota: null });
  });
});
