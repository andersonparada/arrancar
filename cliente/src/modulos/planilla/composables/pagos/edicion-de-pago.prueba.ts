import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  avisoDeExcesoEnElRetiro,
  datosDeCheques,
  datosDePagoSinBanco,
  datosDeReparto,
  datosDeTransferencia,
  edicionDePagoVacia,
  formasDisponibles,
  problemasDelPago,
} from './edicion-de-pago';
import { avisoDelDiaDePago, resumenDelPago } from './resumen-del-pago';

beforeEach(() => setActivePinia(createPinia()));

describe('formasDisponibles', () => {
  it('con Bancos ofrece las de Bancos y sin Bancos solo el efectivo', () => {
    expect(formasDisponibles(true)).toEqual(['transferencia', 'cheques', 'retiro']);
    expect(formasDisponibles(false)).toEqual(['sin_banco']);
  });
});

describe('problemasDelPago', () => {
  it('pide al menos un recibo', () => {
    expect(problemasDelPago(edicionDePagoVacia('transferencia', []))).toHaveProperty('recibos');
  });

  it('pide el medio según la forma', () => {
    expect(problemasDelPago(edicionDePagoVacia('transferencia', ['1']))).toHaveProperty('cuentaBancariaId');
    expect(problemasDelPago(edicionDePagoVacia('cheques', ['1']))).toHaveProperty('chequeraId');
    expect(problemasDelPago(edicionDePagoVacia('retiro', ['1']))).toHaveProperty('retiroId');
    expect(problemasDelPago({ ...edicionDePagoVacia('transferencia', ['1']), cuentaBancariaId: 'c' })).toEqual({});
  });

  it('el efectivo sin banco pide pagador y la constancia de cada persona', () => {
    const edicion = edicionDePagoVacia('sin_banco', ['1', '2']);
    expect(Object.keys(problemasDelPago(edicion))).toEqual(['pagador', 'constancias']);
    const completa = { ...edicion, pagador: 'Don Luis', constancias: { '1': 'firma', '2': 'huella' } as const };
    expect(problemasDelPago(completa)).toEqual({});
  });

  it('dice cuántas constancias faltan', () => {
    const edicion = {
      ...edicionDePagoVacia('sin_banco', ['1', '2']),
      pagador: 'Don Luis',
      constancias: { '1': 'firma' } as const,
    };
    expect(problemasDelPago(edicion).constancias).toContain('una persona');
  });
});

describe('solicitudes', () => {
  it('nunca llevan montos', () => {
    const edicion = { ...edicionDePagoVacia('transferencia', ['1']), cuentaBancariaId: 'c', referencia: ' ref ' };
    expect(datosDeTransferencia(edicion, 'k')).toEqual({
      reciboIds: ['1'],
      cuentaBancariaId: 'c',
      referencia: 'ref',
      claveDeIdempotencia: 'k',
    });
  });

  it('un cheque por recibo en la misma chequera', () => {
    const edicion = { ...edicionDePagoVacia('cheques', ['1', '2']), chequeraId: 'q' };
    expect(datosDeCheques(edicion, 'k').cheques).toEqual([
      { reciboId: '1', chequeraId: 'q' },
      { reciboId: '2', chequeraId: 'q' },
    ]);
  });

  it('el efectivo sin banco lleva la constancia de cada recibo', () => {
    const edicion = {
      ...edicionDePagoVacia('sin_banco', ['1']),
      pagador: ' Luis ',
      constancias: { '1': 'huella' } as const,
    };
    expect(datosDePagoSinBanco(edicion, 'k')).toMatchObject({
      pagador: 'Luis',
      recibos: [{ reciboId: '1', constancia: 'huella' }],
    });
  });
});

describe('resumenDelPago', () => {
  it('dice cuántos, cuánto y de dónde, y sin montos omite la cifra', () => {
    const edicion = edicionDePagoVacia('transferencia', ['1', '2']);
    expect(resumenDelPago(edicion, { total: 30050, medio: 'Cuenta Alfa', ultimoDia: '2026-03-15' })).toContain(
      '2 recibos por',
    );
    expect(resumenDelPago(edicion, { total: null, medio: 'Cuenta Alfa', ultimoDia: '2026-03-15' })).not.toContain(
      ' por ',
    );
    expect(resumenDelPago(edicion, { total: null, medio: 'Cuenta Alfa', ultimoDia: '2026-03-15' })).toContain(
      'Cuenta Alfa',
    );
  });
});

describe('avisoDeExcesoEnElRetiro', () => {
  it('avisa solo cuando lo repartido pasa de lo que queda', () => {
    expect(avisoDeExcesoEnElRetiro(20000, '100.00')).toContain('pasa de lo que queda');
    expect(avisoDeExcesoEnElRetiro(10000, '100.00')).toBeNull();
    expect(avisoDeExcesoEnElRetiro(null, '100.00')).toBeNull();
    expect(avisoDeExcesoEnElRetiro(100, null)).toBeNull();
  });
});

describe('la fecha de entrega', () => {
  const edicion = { ...edicionDePagoVacia('sin_banco', ['r1']), pagador: 'Ana', constancias: { r1: 'firma' as const } };

  it('viaja solo si se escribió, en las dos formas en efectivo y en ninguna de Bancos', () => {
    expect(datosDePagoSinBanco(edicion, 'c')).not.toHaveProperty('fecha');
    expect(datosDePagoSinBanco({ ...edicion, fecha: '2026-03-13' }, 'c').fecha).toBe('2026-03-13');
    expect(datosDePagoSinBanco({ ...edicion, forma: 'guardado', fecha: '2026-03-13' }, 'c').fecha).toBe('2026-03-13');
    const escrita = { ...edicion, fecha: '2026-03-13' };
    expect(datosDeTransferencia({ ...escrita, forma: 'transferencia' }, 'c').fecha).toBe('2026-03-13');
    expect(datosDeCheques({ ...escrita, forma: 'cheques' }, 'c').fecha).toBe('2026-03-13');
    expect(datosDeReparto({ ...escrita, forma: 'retiro' }, 'c').fecha).toBe('2026-03-13');
    expect(datosDeTransferencia({ ...edicion, forma: 'transferencia', fecha: '' }, 'c')).not.toHaveProperty('fecha');
  });

  it('en el mismo mes, avisa solo de una fecha escrita anterior al último día de la planilla', () => {
    const aviso = (fecha: string, forma: 'sin_banco' | 'guardado' | 'transferencia' = 'guardado') =>
      avisoDelDiaDePago({ ...edicion, forma, fecha }, { desde: '2026-03-01', hasta: '2026-03-15' }, '2026-03-14');

    expect(aviso('2026-03-13', 'sin_banco')).toContain('puede pagar así');
    expect(aviso('2026-03-13')).toContain('ya se contó después');
    expect(aviso('2026-03-13')).not.toContain('contador');
    expect(aviso('2026-03-15')).toBeNull();
    expect(aviso('')).toBeNull();
    expect(aviso('2026-03-13', 'transferencia')).toBeNull();
  });

  const DEL_CRUCE =
    'La entrega queda en diciembre de 2026 y la planilla termina el 03/01/2027. Puede pagar así: el pago se registra en diciembre y el costo de la planilla, en enero. Avise a su contador.';

  it('avisa del cruce de mes con la fecha vacía (hoy) o escrita, en las dos formas en efectivo', () => {
    const aviso = (fecha: string, forma: 'sin_banco' | 'guardado' | 'transferencia' = 'sin_banco') =>
      avisoDelDiaDePago({ ...edicion, forma, fecha }, { desde: '2026-12-21', hasta: '2027-01-03' }, '2026-12-31');

    expect(aviso('')).toBe(DEL_CRUCE);
    expect(aviso('2026-12-30', 'guardado')).toContain('ya se contó después del 30/12/2026');
    expect(aviso('', 'transferencia')).toBeNull();
  });

  it('no avisa si la entrega cae en el mes siguiente al fin de la planilla: es una deuda normal al cierre', () => {
    expect(avisoDelDiaDePago(edicion, { desde: '2026-12-21', hasta: '2026-12-27' }, '2027-01-02')).toBeNull();
    expect(
      avisoDelDiaDePago(
        { ...edicion, fecha: '2027-01-02' },
        { desde: '2026-12-21', hasta: '2026-12-27' },
        '2027-01-05',
      ),
    ).toBeNull();
  });

  it('la confirmación repite el aviso del cruce de mes', () => {
    const datos = { total: null, medio: '', ultimoDia: '2027-01-03' };

    expect(resumenDelPago({ ...edicion, fecha: '2026-12-31' }, datos)).toContain(DEL_CRUCE);
    expect(resumenDelPago({ ...edicion, fecha: '2027-01-02' }, datos)).not.toContain('contador');
  });

  it('la confirmación dice la fecha cuando no es hoy', () => {
    const resumen = (fecha: string) => resumenDelPago({ ...edicion, fecha }, { total: null, medio: '', ultimoDia: '' });

    expect(resumen('2026-03-13')).toContain('Fecha de entrega: ');
    expect(resumen('')).not.toContain('Fecha de entrega');
  });
});

describe('lo que se dice antes de confirmar', () => {
  const edicion = { ...edicionDePagoVacia('guardado', ['r1']), pagador: 'Ana', fecha: '2026-11-30' };
  const datos = { total: null, medio: '', ultimoDia: '2026-12-06' };

  it('avisa a quien aprobó la planilla que también la paga', () => {
    expect(resumenDelPago(edicion, { ...datos, laAprobo: true })).toContain('usted aprobó esta planilla');
    expect(resumenDelPago(edicion, datos)).not.toContain('aprobó');
  });

  it('del dinero guardado no promete que se pueda pagar en una fecha que quizá ya se contó', () => {
    const resumen = resumenDelPago(edicion, datos);

    expect(resumen).not.toContain('Puede pagar así');
    expect(resumen).toContain('ya se contó después del 30/11/2026');
  });
});
