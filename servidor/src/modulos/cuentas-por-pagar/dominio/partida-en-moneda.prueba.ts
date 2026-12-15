import { describe, expect, it } from 'vitest';
import { diaAnteriorDe, fechaDeOrigenDe, partidaDeDocumento, type DocumentoEnMoneda } from './partida-en-moneda.js';

const RANGO = { desde: '2026-05-01', hasta: '2026-05-31' };

const factura = (cambios: Partial<DocumentoEnMoneda> = {}): DocumentoEnMoneda => ({
  id: 'doc-1',
  proveedor: 'Proveedor Uno',
  tipo: 'factura',
  serie: 'A',
  numero: '15',
  origen: 'libro_de_compras',
  esNota: false,
  moneda: 'USD',
  fechaDeEfecto: '2026-04-10',
  tipoDeCambio: '7.7',
  totalEnQuetzalesCentavos: 862400,
  retencionesEnQuetzalesCentavos: 13860,
  montoOriginalCentavos: 110200,
  saldoAlFinalCentavos: 80200,
  ...cambios,
});

const contexto = (cambios = {}) => ({
  rango: RANGO,
  fechaDeInicio: null,
  saldoAlInicioCentavos: 110200,
  hechos: [],
  ...cambios,
});

describe('partidaDeDocumento', () => {
  it('un cargo es un pasivo con el valor original sin la retención y el saldo del inicio', () => {
    const partida = partidaDeDocumento(factura(), contexto())!;

    expect(partida).toMatchObject({
      naturaleza: 'cuenta_por_pagar',
      sentido: 'pasivo',
      forma: 'partida',
      monetaria: true,
      valorOriginalEnQuetzalesCentavos: 848540,
      montoOriginalCentavos: 110200,
      saldoAlInicioCentavos: 110200,
      saldoAlFinalCentavos: 80200,
      descripcion: 'Documento A-15 · Proveedor Uno',
    });
  });

  it('una nota con saldo es un activo y su valor original incluye el total', () => {
    const nota = factura({ esNota: true, tipo: 'nota_de_credito', retencionesEnQuetzalesCentavos: 0 });

    expect(partidaDeDocumento(nota, contexto())).toMatchObject({
      naturaleza: 'saldo_a_favor',
      sentido: 'activo',
      valorOriginalEnQuetzalesCentavos: 862400,
      descripcion: 'Nota de crédito A-15 · Proveedor Uno',
    });
  });

  it('si nació en el mes no trae saldo al inicio aunque el corte diga otra cosa', () => {
    const nuevo = factura({ fechaDeEfecto: '2026-05-04', saldoAlFinalCentavos: 110200 });

    expect(partidaDeDocumento(nuevo, contexto())).toMatchObject({
      saldoAlInicioCentavos: 0,
      fechaDeOrigen: '2026-05-04',
    });
  });

  it('un documento que aún no existía al final del mes no se informa', () => {
    expect(partidaDeDocumento(factura({ fechaDeEfecto: '2026-06-02' }), contexto())).toBeNull();
  });

  it('un documento sin saldo ni movimiento en el mes no se informa', () => {
    const saldado = factura({ saldoAlFinalCentavos: 0 });

    expect(partidaDeDocumento(saldado, contexto({ saldoAlInicioCentavos: 0 }))).toBeNull();
  });

  it('un saldo inicial nace en la fecha de corte y se valúa al tipo de esa fecha', () => {
    const inicial = factura({ origen: 'saldo_inicial', fechaDeEfecto: '2025-12-01', tipoDeCambio: '7.7' });

    const partida = partidaDeDocumento(
      inicial,
      contexto({ fechaDeInicio: '2026-05-01', saldoAlInicioCentavos: 110200 }),
    )!;

    expect(partida).toMatchObject({
      fechaDeOrigen: '2026-04-30',
      saldoAlInicioCentavos: 110200,
      valorOriginalEnQuetzalesCentavos: 848540,
      descripcion: 'Saldo inicial A-15 · Proveedor Uno',
    });
  });

  it('un saldo inicial cuyo corte cae dentro del mes nace en él', () => {
    const inicial = factura({ origen: 'saldo_inicial', fechaDeEfecto: '2025-12-01', saldoAlFinalCentavos: 110200 });

    expect(partidaDeDocumento(inicial, contexto({ fechaDeInicio: '2026-05-11' }))).toMatchObject({
      fechaDeOrigen: '2026-05-10',
      saldoAlInicioCentavos: 0,
    });
  });
});

describe('fechas', () => {
  it('el día anterior cruza el mes y el año', () => {
    expect(diaAnteriorDe('2026-01-01')).toBe('2025-12-31');
    expect(diaAnteriorDe('2026-03-01')).toBe('2026-02-28');
  });

  it('sin fecha de inicio el saldo inicial cuenta desde su emisión', () => {
    expect(fechaDeOrigenDe(factura({ origen: 'saldo_inicial', fechaDeEfecto: '2025-12-01' }), null)).toBe('2025-12-01');
  });
});
