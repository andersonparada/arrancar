import { describe, expect, it } from 'vitest';
import {
  AVISO_DE_DESCARTE,
  AVISO_DE_DESCARTE_EN_SALDOS_INICIALES,
  avisosDeLaDevolucion,
  avisosDelDescarte,
  type EntornoDeSaldosIniciales,
  type NotaDeLaFactura,
} from './avisos-de-descarte.js';
import { causaDelDescarte, type CausaPedida } from './descarte.js';
import { CausaDeDescarteNoAplica, CausaDeDescarteObligatoria } from './errores-de-recepcion.js';
import { estaFueraDePlazo, preguntaDeCausa } from './pregunta-de-causa.js';

const INICIO = '2026-01-01';
const factura = (fechaEmision: string, esInventario = true) => ({
  tipoDeDocumento: 'factura',
  fechaEmision,
  esInventario,
});
const causa = (fechaEmision: string, pedido: Partial<CausaPedida>, fechaDeInicio: string | null = INICIO) =>
  causaDelDescarte(
    { linea: factura(fechaEmision), fechaDeInicio },
    { pedida: null, propuesta: 'saldos_iniciales', ...pedido },
  );

describe('la causa que queda en el descarte', () => {
  it('en una compra anterior es la pedida o la propuesta, y con `ninguna` obliga a elegir', () => {
    expect(causa('2025-12-31', {})).toBe('saldos_iniciales');
    expect(causa('2025-12-31', { propuesta: 'gasto' })).toBe('gasto');
    expect(causa('2025-12-31', { pedida: 'gasto' })).toBe('gasto');
    expect(() => causa('2025-12-31', { propuesta: 'ninguna' })).toThrow(CausaDeDescarteObligatoria);
  });

  it('en una posterior (el día del inicio ya lo es) solo admite que ya estaba contada, sin usar la propuesta', () => {
    expect(causa(INICIO, {})).toBeNull();
    expect(causa('2026-01-05', { pedida: 'saldos_iniciales' })).toBe('saldos_iniciales');
    expect(() => causa(INICIO, { pedida: 'gasto' })).toThrow(CausaDeDescarteNoAplica);
  });

  it('sin fecha de inicio o en una línea sin marca no hay causa', () => {
    expect(causa('2025-12-31', {}, null)).toBeNull();
    expect(() => causa('2025-12-31', { pedida: 'gasto' }, null)).toThrow(CausaDeDescarteNoAplica);
    const nota = { linea: factura('2025-12-31', false), fechaDeInicio: INICIO };
    expect(causaDelDescarte(nota, { pedida: null, propuesta: 'ninguna' })).toBeNull();
    expect(() => causaDelDescarte(nota, { pedida: 'saldos_iniciales', propuesta: 'gasto' })).toThrow(
      CausaDeDescarteNoAplica,
    );
  });
});

describe('qué se pregunta y el plazo', () => {
  const pregunta = (fechaEmision: string, cambios = {}) =>
    preguntaDeCausa(factura(fechaEmision), {
      fechaDeInicio: INICIO,
      meses: 3,
      haySaldosIniciales: true,
      ...cambios,
    });

  it('obligatoria en la anterior; en la posterior, casilla solo con saldos iniciales', () => {
    expect(pregunta('2025-12-31', { haySaldosIniciales: false })).toBe('obligatoria');
    expect(pregunta('2026-04-01')).toBe('opcional');
    expect(pregunta('2026-04-02')).toBe('opcional_fuera_de_plazo');
    expect(pregunta('2026-02-01', { haySaldosIniciales: false })).toBe('no_se_ofrece');
    expect(pregunta('2025-12-31', { fechaDeInicio: null })).toBe('no_se_ofrece');
    expect(
      preguntaDeCausa(factura('2025-12-31', false), {
        ...{ fechaDeInicio: INICIO },
        meses: 3,
        haySaldosIniciales: true,
      }),
    ).toBe('no_se_ofrece');
  });

  it('con 0 meses todo queda fuera, y si el mes no tiene el día vale el último', () => {
    expect(estaFueraDePlazo(INICIO, { fechaDeInicio: INICIO, meses: 0 })).toBe(true);
    expect(estaFueraDePlazo('2026-02-28', { fechaDeInicio: '2026-01-31', meses: 1 })).toBe(false);
    expect(estaFueraDePlazo('2026-03-01', { fechaDeInicio: '2026-01-31', meses: 1 })).toBe(true);
  });
});

const nota = (cambios: Partial<NotaDeLaFactura> = {}): NotaDeLaFactura => ({
  documento: 'S-7',
  sinMarca: false,
  descartada: false,
  ...cambios,
});
const saldos = (cambios: Partial<EntornoDeSaldosIniciales> = {}): EntornoDeSaldosIniciales => ({
  plazo: { fechaDeInicio: INICIO, meses: 3 },
  haySaldosIniciales: true,
  notas: [],
  ...cambios,
});

describe('avisos del descarte', () => {
  const avisos = (fechaEmision: string, saldosIniciales: EntornoDeSaldosIniciales | null) =>
    avisosDelDescarte({ linea: factura(fechaEmision), quitoLaMarca: true, saldosIniciales });

  it('sin la causa de los saldos iniciales es el de siempre; una nota sin marca no avisa', () => {
    expect(avisos('2025-12-31', null)).toEqual([AVISO_DE_DESCARTE]);
    expect(avisosDelDescarte({ linea: factura(INICIO), quitoLaMarca: false, saldosIniciales: null })).toEqual([]);
  });

  it('en una anterior solo avisa de las notas sin marca', () => {
    const lista = avisos(
      '2025-12-31',
      saldos({ haySaldosIniciales: false, notas: [nota({ sinMarca: true }), nota()] }),
    );

    expect(lista).toHaveLength(2);
    expect(lista[0]).toBe(AVISO_DE_DESCARTE_EN_SALDOS_INICIALES);
    expect(lista[1]).toContain('nota de crédito S-7 sin marca');
  });

  it('en una posterior avisa del plazo y de que no hay saldos iniciales, en ese orden', () => {
    const lista = avisos('2026-04-02', saldos({ haySaldosIniciales: false }));

    expect(lista[1]).toContain(
      'La compra es del 02/04/2026, más de 3 meses después del inicio de la empresa (01/01/2026)',
    );
    expect(lista[2]).toContain('no tiene saldos iniciales');
    expect(avisos('2026-04-01', saldos())).toHaveLength(1);
  });

  it('con 1 mes, con 0 y en una nota el aviso del plazo cambia', () => {
    expect(avisos('2026-03-01', saldos({ plazo: { fechaDeInicio: INICIO, meses: 1 } }))[1]).toContain(
      'más de 1 mes después',
    );
    expect(avisos(INICIO, saldos({ plazo: { fechaDeInicio: INICIO, meses: 0 } }))[1]).toBe(
      'La compra es del 01/01/2026. Confirme que ya estaba en el saldo inicial; si no, devuélvala a la bandeja y descártela sin marcar la casilla.',
    );
    const deNota = avisosDelDescarte({
      linea: { tipoDeDocumento: 'nota_de_credito', fechaEmision: '2026-05-01' },
      quitoLaMarca: true,
      saldosIniciales: saldos({ notas: [nota({ sinMarca: true })] }),
    });
    expect(deNota).toHaveLength(2);
    expect(deNota[1]).toContain('La nota de crédito es del 01/05/2026');
    expect(deNota[1]).toContain('el saldo inicial ya la traía rebajada');
  });

  it('al devolver avisa del saldo inicial y de cada nota que sigue descartada', () => {
    const notas = [nota({ descartada: true }), nota({ documento: 'S-8' })];
    const linea = factura('2025-12-31');

    const contada = avisosDeLaDevolucion({ linea, causa: 'saldos_iniciales', notas });

    expect(contada[0]).toContain('quite la mercadería del saldo inicial');
    expect(contada[1]).toContain('nota de crédito S-7 descartada');
    expect(contada).toHaveLength(2);
    expect(avisosDeLaDevolucion({ linea, causa: 'gasto', notas })).toHaveLength(1);
    expect(avisosDeLaDevolucion({ linea, causa: null, notas: [] })).toEqual([]);
    const deNota = { tipoDeDocumento: 'nota_de_credito' };
    expect(avisosDeLaDevolucion({ linea: deNota, causa: 'saldos_iniciales', notas })).toEqual([
      expect.stringContaining('ya rebajada'),
    ]);
  });
});
