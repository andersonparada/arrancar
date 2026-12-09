import { describe, expect, it } from 'vitest';
import {
  ajusteDeChequeraAGuardar,
  ajusteDeCuentaAGuardar,
  capaDeLaHoja,
  capaDeLaPosicion,
  fantasmaDelCampo,
  formatoDeAbajo,
  formatoDeLaCuenta,
  fundir,
  hojasDelAjuste,
  quitarHoja,
  resolverFormato,
} from './capas-del-formato';
import { copiaDelFormato } from './ajustes-de-formato';
import { conModoDeFecha } from './campos-del-formato';
import { formatoDeEjemplo } from './ejemplos-de-formato';

const sinAjustes = { cuenta: {}, chequera: {} };

describe('fundir y resolverFormato', () => {
  it('gana la más específica, hoja por hoja', () => {
    const { formato } = resolverFormato(formatoDeEjemplo(), {
      cuenta: { beneficiario: { xMm: 30, yMm: 20 } },
      chequera: { beneficiario: { xMm: 31 } },
    });
    expect(formato.beneficiario).toMatchObject({ xMm: 31, yMm: 20, anchoMm: 105, visible: true });
  });

  it('no cambia el formato de la base', () => {
    const base = formatoDeEjemplo();
    resolverFormato(base, { cuenta: { beneficiario: { xMm: 30 } }, chequera: { beneficiario: { yMm: 1 } } });
    expect(base).toEqual(formatoDeEjemplo());
  });

  it('la cuenta puede apagar un campo con null', () => {
    const base = { ...formatoDeEjemplo() };
    base.talonFecha = { xMm: 10, yMm: 60, anchoMm: 40, visible: true };
    expect(formatoDeLaCuenta(base, { talonFecha: null }).talonFecha).toBeNull();
  });

  it('la chequera no vuelve a prender lo que la cuenta apagó: queda huérfano', () => {
    const base = formatoDeEjemplo();
    base.talonConcepto = { xMm: 10, yMm: 60, anchoMm: 40, visible: true };
    const { formato, huerfanas } = resolverFormato(base, {
      cuenta: { talonConcepto: null },
      chequera: { talonConcepto: { xMm: 12 } },
    });
    expect(formato.talonConcepto).toBeNull();
    expect(huerfanas).toEqual(['talonConcepto.xMm']);
  });

  it('si la cuenta pasa la fecha a texto, el ajuste de fecha.dia es huérfano y el formato no se daña', () => {
    const { formato, huerfanas } = resolverFormato(conModoDeFecha(formatoDeEjemplo(), 'casillas'), {
      cuenta: { fecha: { modo: 'texto', lugarYFecha: { xMm: 95, yMm: 12, anchoMm: 75, visible: true } } },
      chequera: { fecha: { dia: { xMm: 106 } } },
    });
    expect(formato.fecha.modo).toBe('texto');
    expect(huerfanas).toEqual(['fecha.dia.xMm']);
  });

  it('la chequera no inventa hojas que no existen', () => {
    const { huerfanas } = resolverFormato(formatoDeEjemplo(), {
      cuenta: {},
      chequera: { cosaRara: { xMm: 1 }, beneficiario: { inventada: 3 } },
    });
    expect(huerfanas).toEqual(['cosaRara.xMm', 'beneficiario.inventada']);
  });

  it('la chequera puede poner un tamaño de letra a un campo que existe', () => {
    const { formato, huerfanas } = resolverFormato(formatoDeEjemplo(), {
      cuenta: {},
      chequera: { beneficiario: { tamanoPt: 12 } },
    });
    expect(formato.beneficiario.tamanoPt).toBe(12);
    expect(huerfanas).toEqual([]);
  });

  it('__proto__ en un ajuste no cambia el prototipo', () => {
    const malo = JSON.parse('{"__proto__":{"polluted":true},"beneficiario":{"__proto__":{"x":1},"xMm":30}}');
    const resultado = fundir(formatoDeEjemplo(), malo) as Record<string, unknown>;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(resultado)).toBeNull();
    expect(resultado.polluted).toBeUndefined();
    expect((resultado.beneficiario as Record<string, unknown>).xMm).toBe(30);
    resolverFormato(formatoDeEjemplo(), { cuenta: {}, chequera: malo });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('hojasDelAjuste', () => {
  it('lista rutas; null y valores sueltos son hojas', () => {
    expect(hojasDelAjuste({ beneficiario: { xMm: 1, yMm: 2 }, talonFecha: null, desplazamiento: {} })).toEqual([
      'beneficiario.xMm',
      'beneficiario.yMm',
      'talonFecha',
      'desplazamiento',
    ]);
  });
});

describe('capaDeLaHoja y capaDeLaPosicion', () => {
  const ajustes = {
    cuenta: { beneficiario: { xMm: 30 }, montoEnNumeros: { yMm: 22 } },
    chequera: { beneficiario: { yMm: 20 } },
  };

  it('sale de la capa más específica que la trae', () => {
    expect(capaDeLaHoja('beneficiario.yMm', ajustes)).toBe('chequera');
    expect(capaDeLaHoja('beneficiario.xMm', ajustes)).toBe('cuenta');
    expect(capaDeLaHoja('beneficiario.anchoMm', ajustes)).toBe('base');
  });

  it('un campo puesto entero por la cuenta sale de la cuenta en cada hoja', () => {
    const completa = { cuenta: { talonFecha: { xMm: 1, yMm: 2, anchoMm: 3, visible: true } }, chequera: {} };
    expect(capaDeLaHoja('talonFecha.anchoMm', completa)).toBe('cuenta');
  });

  it('la posición sale de la capa más específica entre x, y y ancho', () => {
    expect(capaDeLaPosicion('beneficiario', ajustes)).toBe('chequera');
    expect(capaDeLaPosicion('montoEnNumeros', ajustes)).toBe('cuenta');
    expect(capaDeLaPosicion('noNegociable', ajustes)).toBe('base');
  });
});

describe('quitarHoja', () => {
  it('quitar una hoja vuelve a la capa de abajo', () => {
    const ajuste = { beneficiario: { xMm: 30, yMm: 20 } };
    expect(quitarHoja(ajuste, 'beneficiario.xMm')).toEqual({ beneficiario: { yMm: 20 } });
    const { formato } = resolverFormato(formatoDeEjemplo(), {
      cuenta: {},
      chequera: quitarHoja(ajuste, 'beneficiario.xMm'),
    });
    expect(formato.beneficiario.xMm).toBe(25);
  });

  it('si el campo se queda vacío, se va entero', () => {
    expect(quitarHoja({ beneficiario: { xMm: 30 }, desplazamiento: { yMm: 1 } }, 'beneficiario.xMm')).toEqual({
      desplazamiento: { yMm: 1 },
    });
  });

  it('quita un campo entero y no hace nada con lo que no hay', () => {
    const ajuste = { beneficiario: { xMm: 30 } };
    expect(quitarHoja(ajuste, 'beneficiario')).toEqual({});
    expect(quitarHoja(ajuste, 'montoEnNumeros.xMm')).toBe(ajuste);
    expect(quitarHoja(ajuste, 'beneficiario.xMm.otra')).toBe(ajuste);
  });

  it('no modifica el ajuste original', () => {
    const ajuste = { beneficiario: { xMm: 30, yMm: 20 } };
    quitarHoja(ajuste, 'beneficiario.xMm');
    expect(ajuste).toEqual({ beneficiario: { xMm: 30, yMm: 20 } });
  });
});

describe('ajuste a guardar', () => {
  it('la cuenta guarda solo lo que difiere de la base', () => {
    const editado = copiaDelFormato(formatoDeEjemplo());
    editado.beneficiario.xMm = 30;
    expect(ajusteDeCuentaAGuardar(formatoDeEjemplo(), editado)).toEqual({ beneficiario: { xMm: 30 } });
  });

  it('la chequera guarda lo mínimo: un valor igual al de abajo no se guarda', () => {
    const abajo = formatoDeLaCuenta(formatoDeEjemplo(), { beneficiario: { xMm: 30 } });
    const editado = copiaDelFormato(abajo);
    editado.beneficiario.yMm = 25;
    editado.montoEnNumeros.xMm = 135;
    expect(ajusteDeChequeraAGuardar(abajo, editado)).toEqual({ beneficiario: { yMm: 25 } });
  });

  it('si el usuario regresa un campo a donde lo deja la cuenta, queda sin ajuste', () => {
    const abajo = formatoDeEjemplo();
    const editado = copiaDelFormato(abajo);
    editado.beneficiario.xMm = 26;
    editado.beneficiario.xMm = 25;
    expect(ajusteDeChequeraAGuardar(abajo, editado)).toEqual({});
  });

  it('la chequera solo guarda posiciones, desplazamiento incluido', () => {
    const abajo = formatoDeEjemplo();
    const editado = copiaDelFormato(abajo);
    editado.desplazamiento = { xMm: 1, yMm: -0.5 };
    editado.beneficiario.visible = false;
    editado.beneficiario.tamanoPt = 12;
    editado.noNegociable.preimpreso = true;
    editado.papel.anchoMm = 200;
    editado.letra.tamanoPt = 14;
    editado.montoEnLetras.segundaLinea = { xMm: 25, yMm: 41, anchoMm: 145 };
    expect(ajusteDeChequeraAGuardar(abajo, editado)).toEqual({
      desplazamiento: { xMm: 1, yMm: -0.5 },
      beneficiario: { tamanoPt: 12 },
      montoEnLetras: { segundaLinea: { yMm: 41 } },
    });
  });

  it('la chequera no guarda el modo de la fecha ni un campo que la cuenta no tiene', () => {
    const abajo = formatoDeEjemplo();
    const editado = conModoDeFecha(copiaDelFormato(abajo), 'casillas');
    editado.talonFecha = { xMm: 1, yMm: 2, anchoMm: 3, visible: true };
    expect(ajusteDeChequeraAGuardar(abajo, editado)).toEqual({});
  });
});

describe('formatoDeAbajo y fantasma', () => {
  const base = formatoDeEjemplo();
  const cuenta = { beneficiario: { xMm: 30 } };

  it('la base no tiene capa de abajo; la cuenta ve la base; la chequera ve base + cuenta', () => {
    expect(formatoDeAbajo(base, 'base', cuenta)).toBeNull();
    expect(formatoDeAbajo(base, 'cuenta', cuenta)?.beneficiario.xMm).toBe(25);
    expect(formatoDeAbajo(base, 'chequera', cuenta)?.beneficiario.xMm).toBe(30);
  });

  it('el fantasma aparece solo si el campo se movió', () => {
    const actual = { xMm: 31, yMm: 24, anchoMm: 105 };
    expect(fantasmaDelCampo(actual, { xMm: 30, yMm: 24, anchoMm: 105 })).toEqual({ xMm: 30, yMm: 24, anchoMm: 105 });
    expect(fantasmaDelCampo(actual, actual)).toBeNull();
    expect(fantasmaDelCampo(actual, null)).toBeNull();
    expect(fantasmaDelCampo(null, actual)).toBeNull();
  });

  it('sin ajustes el resultado es la base', () => {
    expect(resolverFormato(base, sinAjustes).formato).toEqual(base);
  });
});
