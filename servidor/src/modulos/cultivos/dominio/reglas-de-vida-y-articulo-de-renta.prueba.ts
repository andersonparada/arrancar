import { describe, expect, it } from 'vitest';
import { ArticuloDeRentaDistinto, RentaMezclaCicloYBolsa } from './errores-de-renta-en-especie.js';
import { avisoDeUnidadDistinta, revisarArticuloDeRenta } from './reglas-de-articulo-de-renta.js';
import { ciclo, contrato, politica, renta } from './reglas-de-renta.soporte.js';
import { motivoFueraDeLaVida, revisarMezclaDeDestinos } from './vida-de-renta.js';

describe('motivoFueraDeLaVida', () => {
  const hoy = '2026-09-15';

  it('el mes cae entre el más temprano (siembra o primer costo) y el cierre o el mes de hoy', () => {
    expect(motivoFueraDeLaVida(ciclo(), { mes: '2026-05-01', hoy })).toBeNull();
    expect(motivoFueraDeLaVida(ciclo(), { mes: '2026-04-01', hoy })).toMatch(/empezó/);
    expect(motivoFueraDeLaVida(ciclo({ primerCosto: '2026-03-10' }), { mes: '2026-03-01', hoy })).toBeNull();
    expect(motivoFueraDeLaVida(ciclo({ cierre: '2026-08-31' }), { mes: '2026-09-01', hoy })).toMatch(/cerró/);
    expect(motivoFueraDeLaVida(ciclo({ cierre: '2026-08-31' }), { mes: '2026-08-01', hoy })).toBeNull();
  });
});

describe('revisarMezclaDeDestinos', () => {
  const mes = '2026-06-01';
  const bolsa = renta({ cicloId: null, parcelasDelCiclo: [], desde: null, hasta: null });

  it('no se mezclan ciclos y bolsa si los ciclos ocupan todas las parcelas', () => {
    const cicloTodas = ciclo({ parcelas: ['p1', 'p2'] });

    expect(() => revisarMezclaDeDestinos(contrato(), { rentas: [bolsa], mes, cicloDestino: cicloTodas })).toThrow(
      RentaMezclaCicloYBolsa,
    );
    const enCiclos = [renta({ parcelasDelCiclo: ['p1', 'p2'] })];
    expect(() => revisarMezclaDeDestinos(contrato(), { rentas: enCiclos, mes, cicloDestino: null })).toThrow(
      RentaMezclaCicloYBolsa,
    );
  });

  it('si ocupan solo algunas, se permite con aviso; sin mezcla no hay nada', () => {
    const avisos = revisarMezclaDeDestinos(contrato(), { rentas: [bolsa], mes, cicloDestino: ciclo() });

    expect(avisos).toEqual([expect.objectContaining({ codigo: 'renta_mezcla_ciclo_y_bolsa' })]);
    expect(revisarMezclaDeDestinos(contrato(), { rentas: [renta()], mes, cicloDestino: ciclo() })).toEqual([]);
    expect(revisarMezclaDeDestinos(contrato(), { rentas: [bolsa], mes: '2026-07-01', cicloDestino: ciclo() })).toEqual(
      [],
    );
  });
});

describe('el artículo y la unidad de la renta', () => {
  const entrada = { politica: politica(), delContrato: null, rentas: [renta()], articuloId: 'frijol' };

  it('un artículo distinto hay que confirmarlo; con la empresa en «bloquear», nunca', () => {
    expect(revisarArticuloDeRenta({ ...entrada, articuloId: 'maiz' }, false)).toEqual([]);
    expect(() => revisarArticuloDeRenta(entrada, false)).toThrow(ArticuloDeRentaDistinto);
    expect(revisarArticuloDeRenta(entrada, true)).toEqual([
      expect.objectContaining({ codigo: 'articulo_de_renta_distinto' }),
    ]);
    const bloqueando = { ...entrada, politica: politica({ articuloDistinto: 'bloquear' }) };
    expect(() => revisarArticuloDeRenta(bloqueando, true)).toThrow(/no lo permite/);
  });

  it('se compara con la renta vigente más reciente: tras confirmar un cambio, el artículo nuevo ya no pide confirmar', () => {
    const rentas = [
      renta({ mes: '2026-01-01', articuloId: 'maiz' }),
      renta({ mes: '2026-02-01', articuloId: 'frijol' }),
    ];

    expect(revisarArticuloDeRenta({ ...entrada, rentas }, false)).toEqual([]);
    expect(() => revisarArticuloDeRenta({ ...entrada, rentas, articuloId: 'maiz' }, false)).toThrow(
      ArticuloDeRentaDistinto,
    );
  });

  it('la unidad que no coincide con el texto del contrato solo avisa; nombre o símbolo, sin tildes ni mayúsculas', () => {
    const quintal = { id: 'u1', nombre: 'Quintal', simbolo: 'qq' };

    expect(avisoDeUnidadDistinta(contrato({ unidadDeEspecie: 'QUINTAL' }), quintal)).toEqual([]);
    expect(avisoDeUnidadDistinta(contrato({ unidadDeEspecie: 'qq' }), quintal)).toEqual([]);
    expect(avisoDeUnidadDistinta(contrato({ unidadDeEspecie: 'arroba' }), quintal)).toEqual([
      expect.objectContaining({ codigo: 'unidad_de_renta_distinta' }),
    ]);
    expect(avisoDeUnidadDistinta(contrato({ unidadDeEspecie: null }), quintal)).toEqual([]);
  });
});
