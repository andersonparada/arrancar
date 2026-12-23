import { describe, expect, it } from 'vitest';
import { hallazgoDeNotasAntiguas, hallazgoDeSoportesAntiguos } from './hallazgos-del-mes.js';
import { hallazgoDePuenteSinModulo, PUENTES } from './puente-sin-modulo.js';

const [inventario, activos] = PUENTES;
const saldo = { cuenta: '2101 Puente', saldoCentavos: 150_000 };

describe('el puente que ningún módulo informó', () => {
  it('con el módulo apagado pide motivo y dice cuánto hay', () => {
    const [hallazgo] = hallazgoDePuenteSinModulo({ puente: inventario!, encendido: false, ...saldo });

    expect(hallazgo).toMatchObject({ codigo: 'puente_sin_modulo', nivel: 'pide_motivo' });
    expect(hallazgo!.mensaje).toBe(
      'La cuenta 2101 Puente tiene Q1500.00 de compras que nadie terminó de recibir y el módulo Inventarios está ' +
        'apagado. Pida a soporte que lo active para recibirlas, o reclasifique el saldo con una partida manual.',
    );
  });

  it('encendido no dice nada (lo dice la cuadratura), ni con saldo cero', () => {
    for (const puente of [inventario!, activos!]) {
      expect(hallazgoDePuenteSinModulo({ puente, encendido: true, ...saldo })).toEqual([]);
      expect(hallazgoDePuenteSinModulo({ puente, encendido: false, ...saldo, saldoCentavos: 0 })).toEqual([]);
    }
  });

  it('Activos fijos apagado pide primero capitalizar o descartar', () => {
    const [hallazgo] = hallazgoDePuenteSinModulo({ puente: activos!, encendido: false, ...saldo });

    expect(hallazgo!.mensaje).toContain(
      'Pida a soporte que lo active y, en «Por capitalizar», capitalice o descarte cada compra',
    );
  });

  it('las notas de años anteriores del mes se recuerdan como aviso', () => {
    expect(hallazgoDeNotasAntiguas(0)).toEqual([]);
    expect(hallazgoDeNotasAntiguas(2)).toMatchObject([{ codigo: 'notas_de_ejercicio_anterior', nivel: 'aviso' }]);
  });
});

describe('los faltantes y pérdidas de un año anterior que recibieron su soporte', () => {
  it('se recuerdan en el cierre como aviso aparte', () => {
    expect(hallazgoDeSoportesAntiguos(0)).toEqual([]);
    expect(hallazgoDeSoportesAntiguos(1)).toEqual([
      {
        codigo: 'soportes_de_ejercicio_anterior',
        nivel: 'aviso',
        mensaje:
          '1 faltante o pérdida de un año anterior recibió su soporte: revise con su contador si cambia lo deducible ' +
          'de ese año y si debe rectificar la declaración',
      },
    ]);
  });
});
