import { describe, expect, it } from 'vitest';
import {
  armarIndicadoresDelHato,
  type EntradaDeIndicadores,
  type HembraParaIndicadores,
} from './indicadores-del-hato.js';

const TOPES = { diasMaximosDeIntervalo: 1095, diasMaximosAbiertos: 730, diasDeAlerta: 150 };

const hembra = (cambios: Partial<HembraParaIndicadores> = {}): HembraParaIndicadores => ({
  ...{ id: 'v', especie: 'bovino', categoria: 'vaca', proposito: 'cria', propiedad: 'propio' },
  ...{ fechaDeNacimiento: '2015-01-01', tramos: [{ localidadId: 'f1', dias: 365 }], localidadAlCierre: 'f1' },
  ...{ servicios: [], diagnosticos: [], partos: [], lactancias: [] },
  ...cambios,
});

/** El informe de 2025. */
const informe = (hembras: HembraParaIndicadores[], cambios: Partial<EntradaDeIndicadores> = {}) =>
  armarIndicadoresDelHato({
    ...{ desde: '2025-01-01', hasta: '2025-12-31', hembras, mesesParaVientre: new Map([['bovino', 21]]) },
    ...{ incluirEnSociedad: true, fincas: new Set(['f1']), filtraPorFinca: false, topes: TOPES },
    ...{ gestacionPorEspecie: new Map([['bovino', 283]]) },
    ...cambios,
  }).porEspecie[0];

const parto = (fecha: string, tipo: 'normal' | 'aborto' = 'normal') => ({
  ...{ fecha, tipo, criasVivas: 1, localidadId: 'f1' },
});
const servicio = (fecha: string) => ({ fecha, localidadId: 'f1' });
const diagnostico = (fecha: string, resultado: 'prenada' | 'vacia', dias: number | null = null) => ({
  ...{ fecha, resultado, localidadId: 'f1' },
  diasDeGestacion: dias,
});

describe('indicadores del período: solo cuentan los eventos del período', () => {
  it('el primer parto de 2018 no aporta a la edad al primer parto de 2025 y su intervalo con el de 2025 es atípico', () => {
    const vaca = hembra({ partos: [parto('2018-03-01'), parto('2025-03-01')] });

    expect(informe([vaca])).toMatchObject({
      edadAlPrimerPartoMeses: null,
      hembrasConEdadAlPrimerParto: 0,
      intervaloEntrePartosDias: null,
      intervalosAtipicos: 1,
    });
  });

  it('con partos en 2023, 2024 y 2025 solo cuenta el intervalo 2024-2025', () => {
    const vaca = hembra({ partos: [parto('2023-01-01'), parto('2024-01-01'), parto('2025-01-01')] });

    expect(informe([vaca])).toMatchObject({ intervaloEntrePartosDias: 366, hembrasConIntervalo: 1 });
  });

  it('la edad al primer parto cuenta si ese parto fue en el período', () => {
    const novilla = hembra({ fechaDeNacimiento: '2022-03-01', partos: [parto('2025-03-01')] });

    expect(informe([novilla])).toMatchObject({ edadAlPrimerPartoMeses: 36, hembrasConEdadAlPrimerParto: 1 });
  });

  it('dos servicios en noviembre de 2024 y la concepción en enero de 2025 dan 3 servicios por concepción en 2025', () => {
    const vaca = hembra({
      servicios: [servicio('2024-11-05'), servicio('2024-11-26'), servicio('2025-01-15')],
      diagnosticos: [diagnostico('2025-03-01', 'prenada', 45)],
    });

    expect(informe([vaca])).toMatchObject({ serviciosPorConcepcion: 3, hembrasConServiciosPorConcepcion: 1 });
  });

  it('el diagnóstico vacío o el parto anterior abren el conteo de servicios', () => {
    const vaca = hembra({
      partos: [parto('2024-01-10')],
      servicios: [servicio('2024-03-01'), servicio('2024-05-01'), servicio('2025-01-20')],
      diagnosticos: [diagnostico('2024-06-10', 'vacia'), diagnostico('2025-03-01', 'prenada', 40)],
    });

    expect(informe([vaca])?.serviciosPorConcepcion).toBe(1);
  });

  it('una concepción de 2024 no entra al informe de 2025', () => {
    const vaca = hembra({
      partos: [parto('2024-01-10')],
      servicios: [servicio('2024-03-01')],
      diagnosticos: [diagnostico('2024-05-01', 'prenada', 45)],
    });

    expect(informe([vaca])).toMatchObject({ serviciosPorConcepcion: null, diasAbiertos: null });
  });
});

describe('indicadores del período: días abiertos', () => {
  it('con diagnóstico positivo van del parto a la concepción, la fecha del diagnóstico menos la gestación', () => {
    const vaca = hembra({
      partos: [parto('2024-12-01')],
      diagnosticos: [diagnostico('2025-04-01', 'prenada', 30)],
    });

    expect(informe([vaca])).toMatchObject({ diasAbiertos: 91, hembrasConDiasAbiertos: 1 });
  });

  it('sin diagnóstico, la concepción es el parto siguiente menos la gestación de la especie', () => {
    const vaca = hembra({ partos: [parto('2024-01-01'), parto('2025-12-01')] });

    expect(informe([vaca])?.diasAbiertos).toBe(417);
  });

  it('los días abiertos de más del tope salen como atípicos y no entran al promedio', () => {
    const lenta = hembra({
      id: 'a',
      partos: [parto('2022-01-01')],
      diagnosticos: [diagnostico('2025-04-01', 'prenada', 0)],
    });
    const normal = hembra({
      id: 'b',
      partos: [parto('2025-01-01')],
      diagnosticos: [diagnostico('2025-04-11', 'prenada', 0)],
    });

    expect(informe([lenta, normal])).toMatchObject({
      diasAbiertos: 100,
      hembrasConDiasAbiertos: 1,
      diasAbiertosAtipicos: 1,
    });
  });

  it('los topes se toman de la configuración', () => {
    const vaca = hembra({ partos: [parto('2024-12-01')], diagnosticos: [diagnostico('2025-04-01', 'prenada', 0)] });
    const estricto = { ...TOPES, diasMaximosAbiertos: 100 };

    expect(informe([vaca], { topes: estricto })).toMatchObject({ diasAbiertos: null, diasAbiertosAtipicos: 1 });
  });
});

describe('indicadores del período: vacas vacías con más de X días al cierre', () => {
  const vacia = (cambios: Partial<HembraParaIndicadores> = {}) => hembra({ partos: [parto('2025-06-01')], ...cambios });

  it('cuenta la vacía con más días desde el parto que el tope, sin promediarla', () => {
    expect(informe([vacia()])).toMatchObject({ vacasVaciasEnAlerta: 1 });
    expect(informe([vacia({ partos: [parto('2025-09-01')] })])?.vacasVaciasEnAlerta).toBe(0);
  });

  it('la preñada no cuenta, y vuelve a contar si abortó', () => {
    const prenada = vacia({ diagnosticos: [diagnostico('2025-08-01', 'prenada', 30)] });
    const abortada = vacia({
      diagnosticos: [diagnostico('2025-08-01', 'prenada', 30)],
      partos: [parto('2025-06-01'), parto('2025-10-01', 'aborto')],
    });

    expect(informe([prenada])?.vacasVaciasEnAlerta).toBe(0);
    expect(informe([abortada])?.vacasVaciasEnAlerta).toBe(1);
  });

  it('se cuenta en la finca donde está al cierre y no cuenta la que ya no está en el hato', () => {
    const enB = vacia({
      tramos: [
        { localidadId: 'f1', dias: 100 },
        { localidadId: 'f2', dias: 265 },
      ],
      localidadAlCierre: 'f2',
    });
    const vendida = vacia({ localidadAlCierre: null });

    expect(informe([enB])?.vacasVaciasEnAlerta).toBe(0);
    expect(informe([enB], { fincas: new Set(['f2']), filtraPorFinca: true })?.vacasVaciasEnAlerta).toBe(1);
    expect(informe([vendida])?.vacasVaciasEnAlerta).toBe(0);
  });
});

describe('indicadores del período: hembras trasladadas con alcance limitado', () => {
  it('el operador que solo ve la finca A, con una vaca que pasó 1 mes en A y 11 en B, da N = 1', () => {
    const vaca = hembra({
      tramos: [
        { localidadId: 'A', dias: 31 },
        { localidadId: 'B', dias: 334 },
      ],
    });

    const resultado = armarIndicadoresDelHato({
      ...{ desde: '2025-01-01', hasta: '2025-12-31', hembras: [vaca], mesesParaVientre: new Map() },
      ...{ incluirEnSociedad: true, fincas: new Set(['A']), filtraPorFinca: true, topes: TOPES },
      gestacionPorEspecie: new Map(),
    });

    expect(resultado.hembrasTrasladadas).toBe(1);
  });
});
