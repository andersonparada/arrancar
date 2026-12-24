import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Arqueo, type DatosParaRegistrarArqueo } from './arqueo.js';
import {
  ArqueoYaAnulado,
  ChequesInvalidos,
  ConteoInvalido,
  MotivoDeDiferenciaObligatorio,
  OtrosMediosInvalidos,
} from './errores-de-arqueos.js';

const registrar = (cambios: Partial<DatosParaRegistrarArqueo> = {}) =>
  Arqueo.registrar({
    empresaId: Identificador.nuevo<'Empresa'>(),
    turnoId: 'turno',
    cajaId: 'caja',
    clase: 'de_cierre',
    arqueadoPor: 'usuario',
    conteo: [{ denominacionCentavos: 10000, cantidad: 2 }],
    cheques: [],
    otrosMedios: [],
    motivoDeDiferencia: null,
    esperado: { efectivoEnCentavos: 20000, chequesEnCentavos: 0, otrosMedios: [] },
    toleranciaEnCentavos: 0,
    eraCiego: false,
    ...cambios,
  });

describe('Arqueo ciego: no revela si cuadra', () => {
  it('guarda el arqueo con diferencia aunque no traiga motivo; el que no es ciego sí lo exige', () => {
    const faltante = { conteo: [{ denominacionCentavos: 10000, cantidad: 1 }] };

    expect(registrar({ ...faltante, eraCiego: true }).diferenciaEnCentavos).toBe(-10000);
    expect(() => registrar({ ...faltante, eraCiego: false })).toThrow(MotivoDeDiferenciaObligatorio);
  });
});

describe('Arqueo: lo contado lo recalcula el servidor', () => {
  it('suma denominación por cantidad y no guarda las líneas en cero, de mayor a menor', () => {
    const arqueo = registrar({
      conteo: [
        { denominacionCentavos: 100, cantidad: 3 },
        { denominacionCentavos: 20000, cantidad: 1 },
        { denominacionCentavos: 25, cantidad: 0 },
      ],
      esperado: { efectivoEnCentavos: 20300, chequesEnCentavos: 0, otrosMedios: [] },
    });

    expect(arqueo.instantanea()).toMatchObject({
      efectivoContadoEnCentavos: 20300,
      conteo: [
        { denominacionCentavos: 20000, cantidad: 1 },
        { denominacionCentavos: 100, cantidad: 3 },
      ],
    });
    expect(arqueo.diferenciaEnCentavos).toBe(0);
  });

  it('rechaza una denominación que no existe, repetida o una cantidad que no es entera', () => {
    const conteo = (...lineas: [number, number][]) =>
      lineas.map(([denominacionCentavos, cantidad]) => ({ denominacionCentavos, cantidad }));

    expect(() => registrar({ conteo: conteo([300, 1]) })).toThrow(ConteoInvalido);
    expect(() => registrar({ conteo: conteo([100, 1], [100, 2]) })).toThrow(ConteoInvalido);
    expect(() => registrar({ conteo: conteo([100, 1.5]) })).toThrow(ConteoInvalido);
    expect(() => registrar({ conteo: conteo([100, -1]) })).toThrow(ConteoInvalido);
  });
});

describe('Arqueo: diferencia, tolerancia y motivo', () => {
  it('un faltante es negativo y exige motivo', () => {
    const faltante = { conteo: [{ denominacionCentavos: 10000, cantidad: 1 }] };

    expect(() => registrar(faltante)).toThrow(MotivoDeDiferenciaObligatorio);
    const arqueo = registrar({ ...faltante, motivoDeDiferencia: ' Cambio mal dado ' });
    expect(arqueo.diferenciaEnCentavos).toBe(-10000);
    expect(arqueo.instantanea().motivoDeDiferencia).toBe('Cambio mal dado');
  });

  it('dentro de la tolerancia no pide motivo, y fuera sí', () => {
    const casi = { conteo: [{ denominacionCentavos: 10000, cantidad: 1 }], esperado: esperado(10025) };

    expect(registrar({ ...casi, toleranciaEnCentavos: 25 }).diferenciaEnCentavos).toBe(-25);
    expect(() => registrar({ ...casi, toleranciaEnCentavos: 24 })).toThrow(MotivoDeDiferenciaObligatorio);
  });

  it('un sobrante también pide motivo', () => {
    expect(() => registrar({ esperado: esperado(15000) })).toThrow(MotivoDeDiferenciaObligatorio);
  });
});

function esperado(efectivoEnCentavos: number, chequesEnCentavos = 0) {
  return { efectivoEnCentavos, chequesEnCentavos, otrosMedios: [] };
}

describe('Arqueo: cheques uno por uno (§5.2)', () => {
  const cheque = (numero: string, montoCentavos: number) => ({ numero, banco: 'Industrial', montoCentavos });

  it('cuenta los cheques aparte del efectivo y compara con lo esperado', () => {
    const arqueo = registrar({
      cheques: [cheque('0001', 5000), cheque('0002', 2500)],
      esperado: esperado(20000, 7500),
    });

    expect(arqueo.instantanea()).toMatchObject({ chequesContadosEnCentavos: 7500, chequesEsperadosEnCentavos: 7500 });
    expect(arqueo.diferenciaDeChequesEnCentavos).toBe(0);
  });

  it('un cheque esperado que no aparece da diferencia y exige motivo, aunque el efectivo cuadre', () => {
    expect(() => registrar({ esperado: esperado(20000, 5000) })).toThrow(MotivoDeDiferenciaObligatorio);
  });

  it('rechaza un cheque repetido, sin número o con monto cero', () => {
    expect(() => registrar({ cheques: [cheque('1', 100), cheque('1', 100)], esperado: esperado(20000, 200) })).toThrow(
      ChequesInvalidos,
    );
    expect(() => registrar({ cheques: [cheque(' ', 100)] })).toThrow(ChequesInvalidos);
    expect(() => registrar({ cheques: [cheque('1', 0)] })).toThrow(ChequesInvalidos);
  });
});

describe('Arqueo: otros medios y anulación', () => {
  it('junta lo declarado con lo esperado de cada medio', () => {
    const arqueo = registrar({
      otrosMedios: [{ medioId: 'tarjeta', montoCentavos: 5000 }],
      esperado: {
        efectivoEnCentavos: 20000,
        chequesEnCentavos: 0,
        otrosMedios: [{ medioId: 'transf', esperadoEnCentavos: 900 }],
      },
    });

    expect(arqueo.instantanea().otrosMedios).toEqual([
      { medioId: 'tarjeta', declaradoEnCentavos: 5000, esperadoEnCentavos: 0 },
      { medioId: 'transf', declaradoEnCentavos: 0, esperadoEnCentavos: 900, sinDeclarar: true },
    ]);
  });

  it('rechaza un medio repetido', () => {
    const medio = { medioId: 'tarjeta', montoCentavos: 1 };
    expect(() => registrar({ otrosMedios: [medio, medio] })).toThrow(OtrosMediosInvalidos);
  });

  it('un arqueo se anula una sola vez', () => {
    const arqueo = registrar();

    arqueo.anular();

    expect(arqueo.instantanea().estado).toBe('anulada');
    expect(() => arqueo.anular()).toThrow(ArqueoYaAnulado);
  });
});
