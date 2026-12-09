import { describe, expect, it } from 'vitest';
import { formatoDeEjemplo } from './ejemplos-de-formato';
import { conLugarUsado, conPropiedad, lugaresDelEditor } from './lugares-del-editor';

describe('lugaresDelEditor', () => {
  it('sigue el orden de la lista: fecha, beneficiario y montos (con el segundo renglón), leyendas y talón', () => {
    const claves = lugaresDelEditor(formatoDeEjemplo()).map((lugar) => lugar.clave);
    expect(claves).toEqual([
      'fecha.lugarYFecha',
      'beneficiario',
      'montoEnNumeros',
      'montoEnLetras',
      'montoEnLetras.segundaLinea',
      'noNegociable',
      'paraAbonoEnCuenta',
      'talonFecha',
      'talonBeneficiario',
      'talonMonto',
      'talonConcepto',
    ]);
  });

  it('marca los que están en el formato y los opcionales sin usar', () => {
    const lugares = lugaresDelEditor(formatoDeEjemplo());
    expect(lugares.find((l) => l.clave === 'beneficiario')).toMatchObject({ usado: true, opcional: false });
    expect(lugares.find((l) => l.clave === 'talonFecha')).toMatchObject({ usado: false, opcional: true });
    expect(lugares.find((l) => l.clave === 'montoEnLetras.segundaLinea')).toMatchObject({
      usado: true,
      opcional: true,
      conLetra: false,
    });
  });

  it('con la fecha en casillas ofrece lugar, día, mes y año', () => {
    const formato = formatoDeEjemplo();
    formato.fecha = {
      modo: 'casillas',
      lugar: null,
      dia: { xMm: 1, yMm: 1, anchoMm: 8, visible: true },
      mes: { xMm: 12, yMm: 1, anchoMm: 8, visible: true },
      anio: { xMm: 24, yMm: 1, anchoMm: 14, visible: true },
    };
    const claves = lugaresDelEditor(formato).map((lugar) => lugar.clave);
    expect(claves.slice(0, 4)).toEqual(['fecha.lugar', 'fecha.dia', 'fecha.mes', 'fecha.anio']);
    expect(lugaresDelEditor(formato)[0]).toMatchObject({ usado: false });
  });
});

describe('conLugarUsado', () => {
  it('empieza a usar un campo del talón en una copia', () => {
    const formato = formatoDeEjemplo();
    const nuevo = conLugarUsado(formato, 'talonFecha', true);
    expect(nuevo.talonFecha).not.toBeNull();
    expect(formato.talonFecha).toBeNull();
  });

  it('quita el segundo renglón de las letras', () => {
    const nuevo = conLugarUsado(formatoDeEjemplo(), 'montoEnLetras.segundaLinea', false);
    expect(nuevo.montoEnLetras.segundaLinea).toBeNull();
  });
});

describe('conPropiedad', () => {
  it('cambia «Se imprime» sin tocar el original', () => {
    const formato = formatoDeEjemplo();
    const nuevo = conPropiedad(formato, 'beneficiario', { visible: false });
    expect(nuevo.beneficiario.visible).toBe(false);
    expect(formato.beneficiario.visible).toBe(true);
  });

  it('un campo que no se usa deja el formato igual', () => {
    const formato = formatoDeEjemplo();
    expect(conPropiedad(formato, 'talonFecha', { visible: false })).toBe(formato);
  });
});
