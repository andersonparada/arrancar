import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import {
  errorDeRango,
  esIdentificador,
  faltanPorTraer,
  fechaIso,
  lineasDelMayor,
  lineasDelRango,
  mensajeDeFallo,
  partirSaldo,
  rangoDelMes,
  rotular,
  sinVacios,
  textoDelNumeroDeDiario,
} from './filtros-de-reporte';

describe('rangoDelMes', () => {
  it('va del primero del mes a hoy', () => {
    expect(rangoDelMes(new Date(2026, 10, 30))).toEqual({ desde: '2026-11-01', hasta: '2026-11-30' });
  });
  it('escribe el día y el mes con dos dígitos', () => {
    expect(fechaIso(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('errorDeRango', () => {
  it('pide las fechas que faltan', () => {
    expect(errorDeRango('', '')).toEqual({ desde: 'Escriba la fecha inicial.', hasta: 'Escriba la fecha final.' });
  });
  it('avisa del rango al revés y dice cómo corregirlo', () => {
    expect(errorDeRango('2026-05-02', '2026-05-01').hasta).toContain('anterior a la inicial');
  });
  it('acepta un rango bueno, aun de un solo día', () => {
    expect(errorDeRango('2026-05-01', '2026-05-01')).toEqual({});
  });
});

describe('sinVacios', () => {
  it('deja fuera lo vacío y recorta el texto', () => {
    expect(sinVacios({ a: ' x ', b: '', c: null, d: undefined, e: 0 })).toEqual({ a: 'x', e: 0 });
  });
});

describe('partirSaldo', () => {
  it('positivo es deudor y negativo acreedor', () => {
    expect(partirSaldo('1200.50')).toEqual({ monto: '1200.50', lado: 'D' });
    expect(partirSaldo('-80.00')).toEqual({ monto: '80.00', lado: 'A' });
  });
  it('el cero no tiene lado', () => {
    expect(partirSaldo('0.00').lado).toBeNull();
  });
});

describe('esIdentificador', () => {
  it('reconoce un uuid y rechaza otro texto', () => {
    expect(esIdentificador('0b3c1f0e-8a52-4d5e-9d7a-5a1f2c3d4e5f')).toBe(true);
    expect(esIdentificador('factura 12')).toBe(false);
  });
});

describe('faltanPorTraer', () => {
  it('nunca es negativo', () => {
    expect(faltanPorTraer(10, 25)).toBe(15);
    expect(faltanPorTraer(30, 25)).toBe(0);
  });
});

describe('mensajeDeFallo', () => {
  it('al reporte demasiado grande le agrega cómo acortarlo', () => {
    const error = new ErrorApi(422, { codigo: 'reporte_demasiado_grande', mensaje: 'Son demasiadas líneas.' });
    expect(mensajeDeFallo(error)).toContain('Acorte el rango');
  });
  it('otros fallos conservan su mensaje', () => {
    expect(mensajeDeFallo(new Error('Sin permiso'))).toBe('Sin permiso');
    expect(mensajeDeFallo('x')).toContain('Revise su conexión');
  });
});

describe('rotular', () => {
  it('escribe una clave técnica para leerse', () => {
    expect(rotular('cuentas-por-pagar')).toBe('Cuentas por pagar');
    expect(rotular('con_error')).toBe('Con error');
  });

  it('pone las tildes que la clave no lleva', () => {
    expect(rotular('provision_bono_14')).toBe('Provisión bono 14');
    expect(rotular('provision_vacaciones')).toBe('Provisión vacaciones');
    expect(rotular('iva_credito_fiscal')).toBe('Iva crédito fiscal');
  });
});

describe('lineasDelRango', () => {
  const igual = (f: string): string => f;
  it('dice el rango y agrega lo demás sin vacíos', () => {
    expect(lineasDelRango({ desde: 'a', hasta: 'b' }, ['Cuenta 1', ''], igual)).toEqual(['Del a al b', 'Cuenta 1']);
  });
  it('sin fechas no inventa rango', () => {
    expect(lineasDelRango({ desde: '', hasta: '' }, ['Todo'], igual)).toEqual(['Todo']);
  });
});

describe('textoDelNumeroDeDiario', () => {
  it('avisa que el mes sigue abierto mientras no hay número', () => {
    expect(textoDelNumeroDeDiario(null)).toBe('Diario: mes sin cerrar');
    expect(textoDelNumeroDeDiario(12)).toBe('Diario n.º 12');
  });
});

describe('lineasDelMayor', () => {
  const sin = { cuentaId: '', codigoDesde: '', codigoHasta: '' };
  it('dice la cuenta elegida', () => {
    expect(lineasDelMayor({ ...sin, cuentaId: 'x' }, '1.1 · Caja')).toEqual(['Cuenta: 1.1 · Caja']);
  });
  it('dice el rango de códigos, aun si solo hay un extremo', () => {
    expect(lineasDelMayor({ ...sin, codigoDesde: '1' }, undefined)).toEqual(['Cuentas 1 a última']);
  });
  it('sin cuenta ni códigos no agrega nada', () => {
    expect(lineasDelMayor(sin, undefined)).toEqual([]);
  });
});
