import { describe, expect, it } from 'vitest';
import {
  anticipoNuevo,
  datosDelAnticipo,
  datosDelPago,
  erroresDeAnticipo,
  erroresDelPago,
  formaInicialDePago,
  formasDePagoDisponibles,
  pagoVacio,
  planillasDelAnticipo,
  registraSinMedioPorOmision,
  datosDelPlan,
} from './edicion-de-anticipo';

const CLAVE = '11111111-1111-4111-8111-111111111111';

describe('erroresDelPago', () => {
  it('la transferencia pide la cuenta, el cheque la chequera y el efectivo quién lo entrega', () => {
    expect(erroresDelPago({ ...pagoVacio(), forma: 'transferencia' }).cuentaBancariaId).toBeDefined();
    expect(erroresDelPago({ ...pagoVacio(), forma: 'cheque' }).chequeraId).toBeDefined();
    expect(erroresDelPago({ ...pagoVacio(), forma: 'efectivo_sin_banco', pagador: '  ' }).pagador).toBeDefined();
    expect(
      erroresDelPago({ ...pagoVacio(), forma: 'efectivo_sin_banco', pagador: 'Don Luis', constancia: 'firma' }),
    ).toEqual({});
  });
});

describe('erroresDeAnticipo', () => {
  it('pide persona y un monto válido', () => {
    const errores = erroresDeAnticipo({ ...anticipoNuevo(), forma: 'efectivo_sin_banco', pagador: 'Luis', monto: '0' });
    expect(errores.trabajadorId).toBeDefined();
    expect(errores.monto).toBeDefined();
  });

  it('un anticipo completo no tiene errores', () => {
    const anticipo = { ...anticipoNuevo('ana'), monto: '500', cuota: '100,00', cuentaBancariaId: 'c1' };
    expect(erroresDeAnticipo(anticipo)).toEqual({});
  });
});

describe('datosDelAnticipo', () => {
  it('manda solo el medio de la forma elegida y la clave de intento', () => {
    const datos = datosDelAnticipo(
      {
        ...anticipoNuevo('ana'),
        monto: '500,50',
        forma: 'cheque',
        chequeraId: 'q1',
        cuentaBancariaId: 'c1',
        pagador: 'x',
      },
      CLAVE,
    );
    expect(datos).toMatchObject({
      trabajadorId: 'ana',
      monto: '500.50',
      forma: 'cheque',
      chequeraId: 'q1',
      cuentaBancariaId: null,
      pagador: null,
      claveDeIdempotencia: CLAVE,
      fecha: null,
    });
  });

  it('en efectivo sin banco no hay referencia y sí quien entrega', () => {
    const datos = datosDelPago(
      { ...pagoVacio(), forma: 'efectivo_sin_banco', pagador: ' Luis ', referencia: 'abc' },
      CLAVE,
    );
    expect(datos).toMatchObject({ pagador: 'Luis', referencia: null });
  });
});

describe('planillasDelAnticipo', () => {
  it('cuenta las planillas que lleva descontarlo', () => {
    expect(planillasDelAnticipo('500', '100')).toBe(5);
    expect(planillasDelAnticipo('500', '300')).toBe(2);
    expect(planillasDelAnticipo('500,00', '99,99')).toBe(6);
  });

  it('sin monto o sin cuota no se sabe', () => {
    expect(planillasDelAnticipo('', '100')).toBeNull();
    expect(planillasDelAnticipo('500', '')).toBeNull();
  });
});

describe('formaInicialDePago', () => {
  it('sin Bancos abre en efectivo sin banco', () => {
    expect(formaInicialDePago({ bancosActivo: false, cuentas: 2, chequeras: 1 })).toBe('efectivo_sin_banco');
    expect(anticipoNuevo(null, 'efectivo_sin_banco').forma).toBe('efectivo_sin_banco');
  });

  it('con Bancos abre en transferencia aunque no vea cuentas ni chequeras', () => {
    expect(formaInicialDePago({ bancosActivo: true, cuentas: 0, chequeras: 0 })).toBe('transferencia');
    expect(formaInicialDePago({ bancosActivo: true, cuentas: 0, chequeras: 1 })).toBe('transferencia');
  });
});

describe('formasDePagoDisponibles', () => {
  it('con Bancos solo transferencia o cheque; sin Bancos solo efectivo', () => {
    expect(formasDePagoDisponibles(true)).toEqual(['transferencia', 'cheque']);
    expect(formasDePagoDisponibles(false)).toEqual(['efectivo_sin_banco']);
  });
});

describe('registrar para que otra persona lo pague', () => {
  it('sin medio de pago no se pide cuenta, chequera ni quién entrega', () => {
    const anticipo = { ...anticipoNuevo('ana', 'transferencia', true), monto: '500' };
    expect(erroresDeAnticipo(anticipo)).toEqual({});
    expect(erroresDeAnticipo({ ...anticipo, paraQueOtroPague: false }).cuentaBancariaId).toBeDefined();
  });

  it('el envío no lleva forma ni medio, solo la clave del intento', () => {
    const datos = datosDelAnticipo(
      { ...anticipoNuevo('ana', 'cheque', true), monto: '500', chequeraId: 'q1', fecha: '2026-12-01', pagador: 'x' },
      CLAVE,
    );
    expect(datos).not.toHaveProperty('forma');
    expect(datos).toMatchObject({
      trabajadorId: 'ana',
      fecha: null,
      cuentaBancariaId: null,
      chequeraId: null,
      referencia: null,
      pagador: null,
      claveDeIdempotencia: CLAVE,
    });
  });

  it('abre listo para registrar sin medio solo con Bancos activo y sin cuentas ni chequeras a la vista', () => {
    expect(registraSinMedioPorOmision({ bancosActivo: true, cuentas: 0, chequeras: 0 })).toBe(true);
    expect(registraSinMedioPorOmision({ bancosActivo: true, cuentas: 1, chequeras: 0 })).toBe(false);
    expect(registraSinMedioPorOmision({ bancosActivo: false, cuentas: 0, chequeras: 0 })).toBe(false);
  });
});

describe('vale del período', () => {
  const vale = () => ({
    ...anticipoNuevo('t1', 'efectivo_sin_banco'),
    monto: '100',
    cuota: 'x',
    autorizacionEscrita: true,
    valeDelPeriodo: true,
    pagador: 'Luis',
    constancia: 'firma' as const,
  });

  it('no pide ni manda cuota ni autorización', () => {
    expect(erroresDeAnticipo(vale())).toEqual({});
    expect(datosDelAnticipo(vale(), 'k')).toMatchObject({
      cuota: null,
      autorizacionEscrita: false,
      valeDelPeriodo: true,
    });
    expect(datosDelPlan(vale())).toMatchObject({ cuota: null, valeDelPeriodo: true });
  });
});
