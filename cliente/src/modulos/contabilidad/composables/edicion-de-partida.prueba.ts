import { describe, expect, it } from 'vitest';
import {
  centavosDe,
  conMonto,
  cuadra,
  datosDePartida,
  esFinDeAnio,
  faltaParaCuadrar,
  formularioDePartida,
  hoyEnTexto,
  lineaEnBlanco,
  montoMalEscrito,
  lineaQueCuadra,
  lineaVacia,
  partidaNueva,
  textoDeCentavos,
  totalesDe,
} from './edicion-de-partida';
import type { Partida } from '../servicios/partidas.api';

const conLinea = (debe: string, haber: string) => ({ ...lineaVacia(), cuentaId: 'c', debe, haber });

describe('montos de una partida', () => {
  it('lee los centavos sin errores de redondeo y tolera comas y vacíos', () => {
    expect(centavosDe('1,500.50')).toBe(150050);
    expect(centavosDe('0.1') + centavosDe('0.2')).toBe(30);
    expect(centavosDe('')).toBe(0);
    expect(centavosDe('abc')).toBe(0);
    expect(centavosDe('-5')).toBe(0);
  });

  it('escribe los centavos con dos decimales', () => {
    expect(textoDeCentavos(150050)).toBe('1500.50');
    expect(textoDeCentavos(5)).toBe('0.05');
  });

  it('escribir en un lado borra el otro de la misma línea', () => {
    const linea = conMonto(conLinea('', '10'), 'debe', '4');
    expect(linea).toMatchObject({ debe: '4', haber: '' });
    expect(conMonto(linea, 'debe', '').haber).toBe('');
  });
});

describe('cuadre', () => {
  it('cuadra solo con totales iguales y mayores que cero', () => {
    expect(cuadra(totalesDe([conLinea('10', ''), conLinea('', '10.00')]))).toBe(true);
    expect(cuadra(totalesDe([conLinea('0.10', ''), conLinea('', '0.1')]))).toBe(true);
    expect(cuadra(totalesDe([conLinea('', ''), conLinea('', '')]))).toBe(false);
    expect(cuadra(totalesDe([conLinea('10', ''), conLinea('', '9')]))).toBe(false);
  });

  it('dice de qué lado falta y cuánto', () => {
    expect(faltaParaCuadrar({ debe: 1000, haber: 400 })).toEqual({ lado: 'haber', centavos: 600 });
    expect(faltaParaCuadrar({ debe: 100, haber: 400 })).toEqual({ lado: 'debe', centavos: 300 });
    expect(faltaParaCuadrar({ debe: 5, haber: 5 })).toBeNull();
  });

  it('la línea nueva trae lo que falta para cuadrar', () => {
    const nueva = lineaQueCuadra([conLinea('25.50', ''), conLinea('', '10')]);
    expect(nueva).toMatchObject({ debe: '', haber: '15.50' });
    expect(lineaQueCuadra([lineaVacia()])).toMatchObject({ debe: '', haber: '' });
  });
});

describe('lo que se envía', () => {
  it('omite los renglones en blanco y manda los montos a dos decimales', () => {
    const formulario = { ...partidaNueva('2026-05-03'), glosa: '  Pago de renta ' };
    formulario.lineas = [conLinea('1500', ''), { ...conLinea('', '1500.5'), descripcion: ' Banco ' }, lineaVacia()];
    const datos = datosDePartida(formulario);
    expect(datos.glosa).toBe('Pago de renta');
    expect(datos.referenciaDeRespaldo).toBeNull();
    expect(datos.lineas).toHaveLength(2);
    expect(datos.lineas[0]).toMatchObject({ debe: '1500.00', haber: '0.00', descripcion: null });
    expect(datos.lineas[1]).toMatchObject({ debe: '0.00', haber: '1500.50', descripcion: 'Banco' });
  });

  it('una partida nueva empieza con dos líneas vacías y la fecha de hoy', () => {
    const nueva = partidaNueva('2026-05-03');
    expect(nueva).toMatchObject({ tipo: 'diario', fecha: '2026-05-03', periodo13: false });
    expect(nueva.lineas).toHaveLength(2);
  });

  it('el borrador guardado vuelve al formulario, conservando localidad y departamento', () => {
    const partida = {
      tipo: 'ajuste',
      fecha: '2026-12-31',
      mes: 13,
      glosa: 'Cierre',
      referenciaDeRespaldo: null,
      lineas: [
        {
          cuentaId: 'a',
          debe: '10.00',
          haber: '0.00',
          descripcion: null,
          terceroId: null,
          localidadId: 'l',
          departamentoId: 'd',
        },
      ],
    } as unknown as Partida;
    const formulario = formularioDePartida(partida);
    expect(formulario).toMatchObject({ periodo13: true, referenciaDeRespaldo: '' });
    expect(formulario.lineas[0]).toMatchObject({ debe: '10.00', haber: '', localidadId: 'l', departamentoId: 'd' });
  });
});

describe('fechas', () => {
  it('el período 13 solo se ofrece el 31 de diciembre', () => {
    expect(esFinDeAnio('2026-12-31')).toBe(true);
    expect(esFinDeAnio('2026-12-30')).toBe(false);
  });

  it('da la fecha local como AAAA-MM-DD', () => {
    expect(hoyEnTexto(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('período 13', () => {
  it('no se envía si la fecha ya no es 31 de diciembre ni para tipos que no lo admiten', () => {
    const base = { ...partidaNueva('2026-12-31'), tipo: 'cierre' as const, periodo13: true, glosa: 'x' };
    expect(datosDePartida(base).periodo13).toBe(true);
    expect(datosDePartida({ ...base, fecha: '2026-12-30' }).periodo13).toBe(false);
    expect(datosDePartida({ ...base, tipo: 'diario' }).periodo13).toBe(false);
  });
});

describe('un monto que no se puede guardar tal como está (NUM-2)', () => {
  it.each(['-500', '100.555', '1,5'])('«%s» no suma ni se redondea, y se dice en qué línea está', (escrito) => {
    const lineas = [conLinea('10', ''), conLinea(escrito, '')];
    expect(centavosDe(escrito)).toBe(0);
    expect(montoMalEscrito(lineas)).toMatch(/^Revise el Debe de la línea 2\. /);
    expect(montoMalEscrito([conLinea('', escrito)])).toMatch(/^Revise el Haber de la línea 1\. /);
  });

  it('un renglón sin cuenta ni detalle con «-500» no se omite sin aviso', () => {
    const suelto = { ...lineaVacia(), debe: '-500' };
    expect(lineaEnBlanco(suelto)).toBe(false);
    expect(montoMalEscrito([suelto])).toContain('signo menos');
    expect(lineaEnBlanco({ ...lineaVacia(), debe: '0.00' })).toBe(true);
  });

  it('lo bien escrito pasa exacto', () => {
    expect(montoMalEscrito([conLinea('1,000.50', ''), conLinea('', '1000.5')])).toBeNull();
  });
});
