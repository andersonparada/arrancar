import { describe, expect, it } from 'vitest';
import type { MayorDeCuentaDto, PartidaDelDiarioDto } from '../../dto/reporte.dto.js';
import { partidaDelDiario } from '../../../pruebas/escenario-de-impresion.soporte.js';
import { inventarioDeEjemplo } from '../../../pruebas/dobles-de-impresion.js';
import { documentoDeInventarios } from './documento-de-inventarios.js';
import { documentoDelDiarioDetallado, documentoDelDiarioResumido } from './documento-del-diario.js';
import { documentoDelMayor } from './documento-del-mayor.js';

const rango = { ejercicio: 2026, desdeMes: 1, hastaMes: 2 };

const celdasDe = (documento: { bloques: Array<{ filas: Array<{ celdas: string[] }> }> }) =>
  documento.bloques.flatMap((b) => b.filas.map((f) => f.celdas));

describe('documento del Diario', () => {
  const anulada: PartidaDelDiarioDto = { ...partidaDelDiario(2), anulada: true };
  const febrero: PartidaDelDiarioDto = { ...partidaDelDiario(3), fecha: '2026-02-10', mes: 2 };
  const partidas = [partidaDelDiario(1), anulada, febrero];

  it('detallado: cada partida con sus líneas, las anuladas marcadas y sin sumar, y los totales al final', () => {
    const filas = documentoDelDiarioDetallado({ ...rango, partidas }).bloques[0]!.filas;

    expect(filas).toHaveLength(3 * 3 + 1);
    expect(filas[0]!.celdas.slice(0, 5)).toEqual(['15/01/2026', '1', '1', '', 'Partida 1']);
    expect(filas[3]!.celdas[4]).toBe('Partida 2 (ANULADA)');
    expect(filas[4]!.estilo).toBe('anulada');
    expect(filas.at(-1)).toMatchObject({ estilo: 'total', celdas: expect.arrayContaining(['2.00']) });
  });

  it('resumido: por mes y cuenta, con la suma de cada mes y el total, sin las anuladas', () => {
    const filas = celdasDe(documentoDelDiarioResumido({ ...rango, partidas }));

    expect(filas).toEqual([
      ['enero de 2026', '1.1.00 Cuenta 0', '1.00', '0.00'],
      ['enero de 2026', '1.1.01 Cuenta 1', '0.00', '1.00'],
      ['', 'Suma de enero de 2026', '1.00', '1.00'],
      ['febrero de 2026', '1.1.00 Cuenta 0', '1.00', '0.00'],
      ['febrero de 2026', '1.1.01 Cuenta 1', '0.00', '1.00'],
      ['', 'Suma de febrero de 2026', '1.00', '1.00'],
      ['', 'Totales', '2.00', '2.00'],
    ]);
  });
});

describe('documento del Diario resumido con el período 13', () => {
  it('el cierre del 31 de diciembre no se suma a diciembre y se rotula aparte', () => {
    const diciembre = { ...partidaDelDiario(1), fecha: '2026-12-31', mes: 12 };
    const cierre = { ...partidaDelDiario(2), fecha: '2026-12-31', mes: 13, tipo: 'cierre' as const };

    const filas = celdasDe(
      documentoDelDiarioResumido({ ejercicio: 2026, desdeMes: 12, hastaMes: 13, partidas: [cierre, diciembre] }),
    );

    expect(filas.map((f) => f[1]).filter((c) => c?.startsWith('Suma de'))).toEqual([
      'Suma de diciembre de 2026',
      'Suma de cierre del ejercicio de 2026',
    ]);
  });
});

describe('documento del Mayor', () => {
  it('una tabla por cuenta con el saldo anterior, los movimientos y el saldo final', () => {
    const cuenta: MayorDeCuentaDto = {
      cuentaId: 'c1',
      codigo: '1.1.01',
      nombre: 'Caja',
      saldoAnterior: '500.00',
      movimientos: [
        {
          partidaId: 'p1',
          numero: 1,
          numeroDeDiario: 1,
          fecha: '2026-01-15',
          tipo: 'diario',
          glosa: 'Cobro',
          descripcion: null,
          debe: '100.00',
          haber: '0.00',
          saldo: '600.00',
        },
      ],
      debe: '100.00',
      haber: '0.00',
      saldoFinal: '600.00',
    };

    const documento = documentoDelMayor({ ...rango, cuentas: [cuenta] });

    expect(documento.bloques[0]!.titulo).toBe('1.1.01 Caja');
    expect(celdasDe(documento).map((f) => f.at(-1))).toEqual(['500.00', '600.00', '600.00']);
  });
});

describe('documento del Libro de Inventarios', () => {
  it('lleva el balance detallado, el rótulo del marco y los espacios de firma', () => {
    const documento = documentoDeInventarios(inventarioDeEjemplo());

    expect(documento.subtitulos).toContain('Preparados conforme a la NIIF para las Pymes (IASB), edición 2015');
    expect(documento.bloques.map((b) => b.titulo)).toEqual(['Balance detallado al 31/12/2026', 'Firmas']);
    expect(documento.bloques[1]!.filas.at(-1)!.celdas).toEqual(['Ana Pérez', 'Luis Gómez — Registro 1234']);
  });
});
