import { beforeEach, describe, expect, it } from 'vitest';
import {
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { DocumentoPorPagar } from '../../../dominio/documento-por-pagar.js';
import { ConsultasEnMemoria } from '../../../pruebas/dobles-de-acciones.js';
import {
  CargaInicialFija,
  documentoSembrado,
  FechasDeEntradaFijas,
  UmbralFijo,
} from '../../../pruebas/dobles-de-aplicaciones.js';
import { AplicacionesEnMemoria, DocumentosEnMemoria } from '../../../pruebas/dobles-de-documentos.js';
import { ListarCargosParaAplicar } from './listar-cargos-para-aplicar.js';

const operador = operadorDePrueba();
let documentos: DocumentosEnMemoria;
let fechas: FechasDeEntradaFijas;
let carga: CargaInicialFija;
let listar: ListarCargosParaAplicar;

beforeEach(() => {
  const aplicaciones = new AplicacionesEnMemoria();
  documentos = new DocumentosEnMemoria(aplicaciones);
  fechas = new FechasDeEntradaFijas();
  carga = new CargaInicialFija();
  listar = new ListarCargosParaAplicar({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    consultas: new ConsultasEnMemoria(documentos, aplicaciones),
    cargaInicial: carga,
    fechasDeEntrada: fechas,
    umbral: new UmbralFijo(),
    reloj: new RelojFijo('2026-06-01'),
  });
});

/** Siembra el documento con su recepción en el libro (`null` lo deja como un saldo inicial). */
function sembrar(cambios: Partial<DocumentoPorPagar>, recepcion: string | null = '2026-03-10'): DocumentoPorPagar {
  const documento = documentoSembrado(cambios);
  documentos.documentos.push(documento);
  fechas.recepciones.set(documento.id, recepcion);
  return documento;
}

const nota = (cambios: Partial<DocumentoPorPagar> = {}, recepcion: string | null = '2026-03-10') =>
  sembrar({ tipo: 'nota_de_credito', totalCentavos: 5000, vencimiento: null, ...cambios }, recepcion);

describe('ListarCargosParaAplicar', () => {
  it('compara el umbral con el total en quetzales de un cargo en dólares', async () => {
    const dolares = sembrar({ estado: 'autorizado', totalCentavos: 500000, totalEnQuetzalesCentavos: 3850000 });
    const origen = nota({ totalCentavos: 5000 });

    const resultado = await listar.ejecutar(operador, origen.id);

    expect(resultado.cargos.find(({ id }) => id === dolares.id)?.sobreUmbralDeBancarizacion).toBe(true);
  });

  it('ofrece primero los autorizados, propone el reparto y marca los que llegan al umbral', async () => {
    const registrado = sembrar({ vencimiento: '2026-04-01', totalCentavos: 4000 });
    const autorizado = sembrar({
      estado: 'autorizado',
      vencimiento: '2026-09-01',
      totalCentavos: 3000000,
      totalEnQuetzalesCentavos: 3000000,
    });
    sembrar({ proveedorId: 'otro' });
    sembrar({ estado: 'anulado' });
    const origen = nota({ totalCentavos: 5000 });

    const resultado = await listar.ejecutar(operador, origen.id);

    expect(resultado.saldoLibre).toBe('50.00');
    expect(resultado.fechaMinima).toBe('2026-03-10');
    expect(
      resultado.cargos.map(({ id, propuesto, sobreUmbralDeBancarizacion }) => [
        id,
        propuesto,
        sobreUmbralDeBancarizacion,
      ]),
    ).toEqual([
      [autorizado.id, '50.00', true],
      [registrado.id, '0.00', false],
    ]);
  });

  it('una nota de saldo inicial parte de la fecha de inicio; una factura no es una nota', async () => {
    const saldoInicial = nota({ origen: 'saldo_inicial', documentoId: null }, null);
    expect((await listar.ejecutar(operador, saldoInicial.id)).fechaMinima).toBe('2026-01-01');
    const factura = sembrar({});
    await expect(listar.ejecutar(operador, factura.id)).rejects.toMatchObject({ codigo: 'no_es_nota_con_saldo' });
  });
});
