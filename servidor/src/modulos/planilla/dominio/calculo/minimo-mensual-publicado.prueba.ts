import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_SUELDO,
  asignadoDe,
  codigosDeAviso,
  entradaDeEjemplo,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import { compararConElMinimo } from './finiquito/minimo-del-finiquito.js';

/** Las seis filas de 2027 (migración 0096), en centavos. En cuatro el mensual es menor que el diario × 365/12. */
const CIFRAS_DE_2027 = [
  { nombre: 'agricola CE1', actividad: 'agricola', diario: 13_212, mensual: 401_867 },
  { nombre: 'agricola CE2', actividad: 'agricola', diario: 12_636, mensual: 384_344 },
  { nombre: 'no agrícola CE1', actividad: 'no_agricola', diario: 14_211, mensual: 432_246 },
  { nombre: 'no agrícola CE2', actividad: 'no_agricola', diario: 13_553, mensual: 412_225 },
  { nombre: 'exportadora y maquila CE1', actividad: 'exportadora_maquila', diario: 11_883, mensual: 361_431 },
  { nombre: 'exportadora y maquila CE2', actividad: 'exportadora_maquila', diario: 11_225, mensual: 341_437 },
] as const;

const ENERO = { desde: '2027-01-01', hasta: '2027-01-31' };
const QUINCENA = { desde: '2027-01-01', hasta: '2027-01-15' };

describe.each(CIFRAS_DE_2027)('mínimo publicado de $nombre', ({ actividad, diario, mensual }) => {
  const avisa = (unidadDelSalario: 'mes' | 'quincena', salarioBase: number, periodo = ENERO) => {
    const condicion = { ...CONDICION_DE_SUELDO, actividad, unidadDelSalario, salarioBase };
    const recibo = reciboDe(
      entradaDeEjemplo({
        periodo,
        periodicidad: unidadDelSalario === 'mes' ? 'mensual' : 'quincenal',
        minimoDiario: diario,
        minimoMensual: mensual,
        tramos: [tramoDe(periodo, condicion, [asignadoDe('sueldo_ordinario')])],
      }),
    );
    return codigosDeAviso(recibo).includes('salario_bajo_el_minimo');
  };

  it('quien gana justo el mensual publicado no avisa; con un centavo menos, sí', () => {
    expect(avisa('mes', mensual)).toBe(false);
    expect(avisa('mes', mensual - 1)).toBe(true);
  });

  it('por quincena se compara con la mitad del mensual publicado', () => {
    const mitad = Math.ceil(mensual / 2);

    expect(avisa('quincena', mitad, QUINCENA)).toBe(false);
    expect(avisa('quincena', mitad - 1, QUINCENA)).toBe(true);
  });

  it('en el finiquito, justo el mensual no supera el mínimo y un centavo más sí', () => {
    const compara = (salarioBase: number) =>
      compararConElMinimo({ unidadDelSalario: 'mes', salarioBase }, { diario, mensual });

    expect(compara(mensual)).toBe('no_supera');
    expect(compara(mensual + 1)).toBe('supera');
  });

  it('en el finiquito, por quincena la mitad redondeada al centavo no supera el mínimo y un centavo más sí', () => {
    const compara = (salarioBase: number) =>
      compararConElMinimo({ unidadDelSalario: 'quincena', salarioBase }, { diario, mensual });
    const mitad = Math.ceil(mensual / 2);

    expect(compara(mitad)).toBe('no_supera');
    expect(compara(mitad + 1)).toBe('supera');
  });

  it('en el finiquito, la jornada parcial también redondea al centavo el mínimo proporcional', () => {
    const compara = (salarioBase: number) => {
      const parcial = { unidadDelSalario: 'quincena', salarioBase, jornada: 'parcial', horasSemanales: '22.0' };
      return compararConElMinimo(parcial, { diario, mensual });
    };
    const cuarto = Math.round(mensual / 4);

    expect(compara(cuarto)).toBe('no_supera');
    expect(compara(cuarto + 1)).toBe('supera');
  });

  it('con parte del mes, el redondeo de la línea no deja bajo el mínimo a quien gana justo el mensual', () => {
    for (let dias = 1; dias < 30; dias += 1) {
      const periodo = { desde: '2027-01-01', hasta: `2027-01-${String(dias).padStart(2, '0')}` };

      expect(avisa('mes', mensual, periodo), `${dias} días`).toBe(false);
    }
  });
});
