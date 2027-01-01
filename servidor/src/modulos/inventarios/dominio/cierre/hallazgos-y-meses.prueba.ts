import { describe, expect, it } from 'vitest';
import { hallazgosDelCierre, type DatosParaHallazgos } from './hallazgos-del-cierre.js';
import { primerDiaDelMes, sumarMeses, ultimoDiaDelMes } from './meses.js';

const sinNada: DatosParaHallazgos = {
  cargaInicialAbierta: false,
  conSaldosIniciales: false,
  recepcionesDeDocumentosAnulados: { cantidad: 0, referencias: [] },
  lineasEnLaBandeja: 0,
  ajustesPorAprobar: 0,
  perdidasPorAprobar: { cantidad: 0, referencias: [] },
  conteosEnCurso: 0,
  sinConteoDelAno: false,
  regimenIsr: 'utilidades',
  trasladosEnTransito: 0,
  lotesVencidos: 0,
  faltantesPorFacturar: { cantidad: 0, referencias: [] },
  entradasSinPrecio: { cantidad: 0, referencias: [] },
  entradasSinFactura: { cantidad: 0, referencias: [], diasDeLaMasAntigua: 0 },
};

describe('hallazgos del cierre', () => {
  it('un mes limpio no tiene hallazgos', () => {
    expect(hallazgosDelCierre(sinNada)).toEqual([]);
  });

  it('lo anotado sin precio bloquea y lo que sigue sin factura solo avisa, con su antigüedad', () => {
    const hallazgos = hallazgosDelCierre({
      ...sinNada,
      entradasSinPrecio: { cantidad: 1, referencias: ['Me llegó 4'] },
      entradasSinFactura: { cantidad: 2, referencias: ['Me llegó 1', 'Me llegó 3'], diasDeLaMasAntigua: 45 },
    });

    expect(hallazgos.map(({ codigo, nivel }) => [codigo, nivel])).toEqual([
      ['entradas_sin_precio', 'bloquea'],
      ['entradas_sin_factura', 'aviso'],
    ]);
    expect(hallazgos[1]!.mensaje).toContain('hace 45 días');
  });

  it('la carga inicial abierta solo bloquea si ya hay saldos iniciales', () => {
    expect(hallazgosDelCierre({ ...sinNada, cargaInicialAbierta: true })).toEqual([]);

    const hallazgos = hallazgosDelCierre({ ...sinNada, cargaInicialAbierta: true, conSaldosIniciales: true });

    expect(hallazgos.map((h) => [h.nivel, h.codigo])).toEqual([['bloquea', 'carga_inicial_abierta']]);
  });

  it('las recepciones de documentos anulados bloquean y dicen cuáles son', () => {
    const hallazgos = hallazgosDelCierre({
      ...sinNada,
      recepcionesDeDocumentosAnulados: { cantidad: 2, referencias: ['Recepción 3', 'Recepción 5'] },
    });

    expect(hallazgos).toEqual([
      expect.objectContaining({
        nivel: 'bloquea',
        codigo: 'recepciones_de_documentos_anulados',
        cantidad: 2,
        detalle: ['Recepción 3', 'Recepción 5'],
      }),
    ]);
  });

  it('bandeja, ajustes por aprobar, tránsito y lotes vencidos solo avisan, y los bloqueos van primero', () => {
    const hallazgos = hallazgosDelCierre({
      ...sinNada,
      lineasEnLaBandeja: 1,
      ajustesPorAprobar: 4,
      trasladosEnTransito: 2,
      lotesVencidos: 3,
      recepcionesDeDocumentosAnulados: { cantidad: 1, referencias: ['Recepción 1'] },
    });

    expect(hallazgos.map((h) => [h.nivel, h.codigo])).toEqual([
      ['bloquea', 'recepciones_de_documentos_anulados'],
      ['aviso', 'lineas_por_recibir'],
      ['aviso', 'ajustes_por_aprobar'],
      ['aviso', 'traslados_en_transito'],
      ['aviso', 'lotes_vencidos'],
    ]);
    expect(hallazgos[2]!.mensaje).toContain('4 ajustes esperan aprobación');
    expect(hallazgos[3]!.mensaje).toContain('2 traslados van en tránsito');
  });
});

describe('el inventario físico en el cierre', () => {
  it('los conteos en curso avisan, y los ajustes van antes que ellos', () => {
    const hallazgos = hallazgosDelCierre({ ...sinNada, ajustesPorAprobar: 1, conteosEnCurso: 2 });

    expect(hallazgos.map((h) => h.codigo)).toEqual(['ajustes_por_aprobar', 'conteos_en_curso']);
    expect(hallazgos[1]!.mensaje).toContain('2 inventarios físicos siguen en curso');
  });

  it('avisa del inventario al 31 de diciembre solo cuando se pide', () => {
    expect(hallazgosDelCierre(sinNada)).toEqual([]);

    const hallazgos = hallazgosDelCierre({ ...sinNada, sinConteoDelAno: true });

    expect(hallazgos).toEqual([expect.objectContaining({ nivel: 'aviso', codigo: 'sin_conteo_en_el_ano' })]);
    expect(hallazgos[0]!.mensaje).toContain('art. 42 num. 3');
  });

  it.each([null, 'opcional_simplificado', 'exento'])(
    'con el régimen de ISR %s aconseja contar sin citar la ley',
    (regimenIsr) => {
      const [hallazgo] = hallazgosDelCierre({ ...sinNada, sinConteoDelAno: true, regimenIsr });

      expect(hallazgo!.mensaje).toContain('31 de diciembre');
      expect(hallazgo!.mensaje).not.toContain('art. 42');
    },
  );
});

describe('meses', () => {
  it('el primer día del mes y el último', () => {
    expect(primerDiaDelMes('2026-06-17')).toBe('2026-06-01');
    expect(ultimoDiaDelMes('2026-06-01')).toBe('2026-06-30');
    expect(ultimoDiaDelMes('2028-02-01')).toBe('2028-02-29');
    expect(ultimoDiaDelMes('2026-12-01')).toBe('2026-12-31');
  });

  it('sumar meses cruza el año hacia los dos lados', () => {
    expect(sumarMeses('2026-12-01', 1)).toBe('2027-01-01');
    expect(sumarMeses('2026-01-01', -1)).toBe('2025-12-01');
  });
});

describe('pérdidas de producción por aprobar', () => {
  it('bloquean el cierre, a diferencia de los demás ajustes', () => {
    const perdidasPorAprobar = { cantidad: 1, referencias: ['Ajuste 3'] };

    const hallazgos = hallazgosDelCierre({ ...sinNada, ajustesPorAprobar: 1, perdidasPorAprobar });

    expect(hallazgos.map((h) => [h.codigo, h.nivel])).toEqual([
      ['perdidas_por_aprobar', 'bloquea'],
      ['ajustes_por_aprobar', 'aviso'],
    ]);
    expect(hallazgos[0]!.mensaje).toContain('Apruébela o rechácela');
  });
});
