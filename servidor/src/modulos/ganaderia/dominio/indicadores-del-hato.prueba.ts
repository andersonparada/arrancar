import { describe, expect, it } from 'vitest';
import {
  armarIndicadoresDelHato,
  type EntradaDeIndicadores,
  type HembraParaIndicadores,
} from './indicadores-del-hato.js';

const TOPES = { diasMaximosDeIntervalo: 1095, diasMaximosAbiertos: 730, diasDeAlerta: 150 };

const hembra = (id: string, cambios: Partial<HembraParaIndicadores> = {}): HembraParaIndicadores => ({
  ...{ id, especie: 'bovino', categoria: 'vaca', proposito: 'cria', propiedad: 'propio' },
  ...{ fechaDeNacimiento: '2022-01-01', tramos: [{ localidadId: 'f1', dias: 365 }] },
  ...{ localidadAlCierre: 'f1', servicios: [], diagnosticos: [], partos: [], lactancias: [] },
  ...cambios,
});

const anual = (
  hembras: HembraParaIndicadores[],
  cambios: Partial<EntradaDeIndicadores> = {},
): EntradaDeIndicadores => ({
  ...{ desde: '2026-01-01', hasta: '2026-12-31', hembras },
  ...{
    mesesParaVientre: new Map([['bovino', 21]]),
    incluirEnSociedad: true,
    fincas: new Set(['f1']),
    filtraPorFinca: false,
    ...{ topes: TOPES, gestacionPorEspecie: new Map([['bovino', 283]]) },
  },
  ...cambios,
});

const parto = { fecha: '2026-03-01', tipo: 'normal' as const, criasVivas: 1, localidadId: 'f1' };
const enDias = (dias: number) => [{ localidadId: 'f1', dias }];

describe('armarIndicadoresDelHato', () => {
  it('la natalidad es de los partos con cría viva sobre los vientres promedio, y los abortos no cuentan como cría', () => {
    const resultado = armarIndicadoresDelHato(
      anual([
        hembra('a', { partos: [parto] }),
        hembra('b', { partos: [{ fecha: '2026-04-01', tipo: 'aborto', criasVivas: 0, localidadId: 'f1' }] }),
        hembra('c', { tramos: enDias(182.5) }),
        hembra('d', { categoria: 'ternera' }),
      ]),
    );

    expect(resultado.porEspecie).toHaveLength(1);
    expect(resultado.porEspecie[0]).toMatchObject({ especie: 'bovino', vientres: 3, partosConCriaViva: 1, abortos: 1 });
    expect(resultado.porEspecie[0]?.vientresPromedio).toBe(2.5);
    expect(resultado.porEspecie[0]?.natalidadPorcentaje).toBe(40);
    expect(resultado.porEspecie[0]?.rotuloDeNatalidad).toBe('Parición con cría viva');
  });

  it('el denominador es el promedio de vientres: la que estuvo medio período pesa la mitad', () => {
    const entera = anual([hembra('a', { partos: [parto] }), hembra('b', { tramos: enDias(73) })]);

    const resultado = armarIndicadoresDelHato(entera).porEspecie[0];

    expect(resultado?.vientresPromedio).toBe(1.2);
    expect(resultado?.natalidadPorcentaje).toBe(83.3);
  });

  it('una novilla es vientre con la edad de reemplazo más los meses extra o con algún evento, y no antes', () => {
    const joven = '2025-06-01';
    const resultado = armarIndicadoresDelHato(
      anual([
        hembra('sin-edad', { categoria: 'novilla', fechaDeNacimiento: joven }),
        hembra('con-edad', { categoria: 'novilla', fechaDeNacimiento: '2024-01-01' }),
        hembra('con-servicio', {
          categoria: 'novilla',
          fechaDeNacimiento: joven,
          servicios: [{ fecha: '2026-05-01', localidadId: 'f1' }],
        }),
      ]),
    );

    expect(resultado.porEspecie[0]?.vientres).toBe(2);
  });

  it('sin edad de vientre para la especie solo cuentan los eventos', () => {
    const sinReglas = anual([hembra('a', { categoria: 'novilla', fechaDeNacimiento: '2018-01-01' })], {
      mesesParaVientre: new Map([['bovino', null]]),
    });

    expect(armarIndicadoresDelHato(sinReglas).porEspecie).toEqual([]);
  });

  it('el ganado en sociedad entra o no según la configuración', () => {
    const hembras = [hembra('a'), hembra('b', { propiedad: 'en_sociedad' })];

    expect(armarIndicadoresDelHato(anual(hembras)).porEspecie[0]?.vientres).toBe(2);
    expect(armarIndicadoresDelHato(anual(hembras, { incluirEnSociedad: false })).porEspecie[0]?.vientres).toBe(1);
  });

  it('cada promedio trae cuántas hembras lo dieron', () => {
    const dosPartos = [parto, { fecha: '2026-11-01', tipo: 'normal' as const, criasVivas: 1, localidadId: 'f1' }];
    const resultado = armarIndicadoresDelHato(
      anual([hembra('a', { partos: dosPartos }), hembra('b', { partos: [parto] }), hembra('c')]),
    ).porEspecie[0];

    expect(resultado).toMatchObject({
      hembrasConIntervalo: 1,
      hembrasConEdadAlPrimerParto: 2,
      hembrasConDiasAbiertos: 1,
    });
    expect(resultado?.intervaloEntrePartosDias).toBe(245);
  });

  it('un período menor de 12 meses lleva la nota y la cifra no se anualiza; uno de 12 meses, no', () => {
    const corto = armarIndicadoresDelHato(
      anual([hembra('a', { partos: [parto], tramos: enDias(90) })], { hasta: '2026-03-31' }),
    );

    expect(corto.notaDeNatalidad).toContain('12 meses');
    expect(corto.porEspecie[0]?.natalidadPorcentaje).toBe(100);
    expect(armarIndicadoresDelHato(anual([hembra('a')])).notaDeNatalidad).toBeNull();
  });

  it('en ovejas la oveja y la borrega con eventos son vientres', () => {
    const oveja = hembra('o', { especie: 'ovino', categoria: 'oveja' });
    const borrega = hembra('b', { especie: 'ovino', categoria: 'borrega' });

    const [ovinos] = armarIndicadoresDelHato(anual([oveja, borrega])).porEspecie;

    expect(ovinos).toMatchObject({ especie: 'ovino', vientres: 1, rotuloDeNatalidad: 'Parición con cría viva' });
  });

  it('las especies que no son bovinas se rotulan como crías vivas por vientre', () => {
    const cerda = hembra('a', { especie: 'porcino', categoria: 'vaca' });

    expect(armarIndicadoresDelHato(anual([cerda])).porEspecie[0]?.rotuloDeNatalidad).toBe('Crías vivas por vientre');
  });

  describe('por finca: cada dato se atribuye a la finca donde estaba la hembra', () => {
    const trasladada = (): HembraParaIndicadores =>
      hembra('t', {
        tramos: [
          { localidadId: 'fa', dias: 31 },
          { localidadId: 'fb', dias: 334 },
        ],
        partos: [{ ...parto, localidadId: 'fb', fecha: '2026-06-01' }],
      });
    const de = (...fincas: string[]) => armarIndicadoresDelHato(anual([trasladada()], { fincas: new Set(fincas) }));

    it('los hembra-días y el parto van a la finca donde estaba, y la suma de las fincas da la empresa', () => {
      const [a, b, todas] = [de('fa').porEspecie[0], de('fb').porEspecie[0], de('fa', 'fb').porEspecie[0]];

      expect(a).toMatchObject({ vientres: 1, partosConCriaViva: 0 });
      expect(a?.vientresPromedio).toBe(0.08);
      expect(b).toMatchObject({ vientres: 1, partosConCriaViva: 1, vientresPromedio: 0.92 });
      expect(todas).toMatchObject({ partosConCriaViva: 1, vientresPromedio: 1, natalidadPorcentaje: 100 });
      expect((a?.vientresPromedio ?? 0) + (b?.vientresPromedio ?? 0)).toBeCloseTo(todas?.vientresPromedio ?? 0, 2);
    });

    it('una finca donde la hembra no estuvo no la cuenta', () => {
      expect(de('fc').porEspecie).toEqual([]);
    });

    it('el intervalo entre partos es de la finca del parto que lo cierra', () => {
      const dosPartos = hembra('d', {
        tramos: [
          { localidadId: 'fa', dias: 100 },
          { localidadId: 'fb', dias: 265 },
        ],
        partos: [
          { ...parto, localidadId: 'fa', fecha: '2026-02-01' },
          { ...parto, localidadId: 'fb', fecha: '2026-12-01' },
        ],
      });
      const en = (finca: string) =>
        armarIndicadoresDelHato(anual([dosPartos], { fincas: new Set([finca]) })).porEspecie[0];

      expect(en('fa')).toMatchObject({ intervaloEntrePartosDias: null, edadAlPrimerPartoMeses: 49 });
      expect(en('fb')).toMatchObject({ intervaloEntrePartosDias: 303, edadAlPrimerPartoMeses: null });
    });
  });
});
