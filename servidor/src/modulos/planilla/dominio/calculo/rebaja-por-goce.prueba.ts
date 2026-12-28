/** La clasificación de cómo baja cada salario con un goce, comparada con lo que de verdad paga el motor. */
import { describe, expect, it } from 'vitest';
import { FORMAS_DE_CALCULO } from '../datos-de-concepto.js';
import { sumarDias } from '../periodos-de-planilla.js';
import type { ConceptoDeCalculo, CondicionDeCalculo } from './entrada.js';
import {
  asignadoDe,
  conceptoDe,
  CATALOGO,
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  entradaDeEjemplo,
  SEMANA,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import { fraccion } from './fraccion.js';
import { calcularRecibo } from './motor.js';
import {
  bajaConElGoce,
  motivoSinRebaja,
  pagaSinMirarLosDias,
  rebajaPorGoce,
  salariosPagadosQueBajan,
  type FormaDeSalario,
} from './rebaja-por-goce.js';

/** Las formas que el motor calcula con la condición sola (porcentajes y fórmulas dependen de otras líneas). */
const DE_LA_CONDICION = FORMAS_DE_CALCULO.filter((forma) => !['porcentaje', 'formula', 'sistema'].includes(forma));

const FORMAS: FormaDeSalario[] = DE_LA_CONDICION.flatMap((formaDeCalculo) =>
  [true, false].flatMap((proporcional) =>
    [true, false].map((conCantidad) => ({ formaDeCalculo, proporcional, conCantidad })),
  ),
);

const GOZADA = new Map(Array.from({ length: 7 }, (_, i) => [sumarDias(SEMANA.desde, i), fraccion(0)]));

/** Lo que la ordinaria paga de ese salario en una semana entera de vacaciones. */
function pagadoEnLaSemanaGozada(forma: FormaDeSalario, condicion: CondicionDeCalculo): number {
  const propio: Partial<ConceptoDeCalculo> = {
    codigo: 'PROBADO',
    formaDeCalculo: forma.formaDeCalculo,
    proporcional: forma.proporcional,
  };
  const asignado = asignadoDe('sueldo_ordinario', { valor: '100', cantidad: forma.conCantidad ? '6' : null }, propio);
  const resultado = calcularRecibo(
    entradaDeEjemplo({
      periodo: SEMANA,
      periodicidad: 'semanal',
      conceptos: CATALOGO.map((otro) => (otro.id === 'sueldo_ordinario' ? conceptoDe(otro.id, propio) : otro)),
      tramos: [tramoDe(SEMANA, condicion, [asignado])],
      goces: GOZADA,
    }),
  );
  if (!resultado.hayRecibo) return 0;
  return resultado.recibo.lineas
    .filter(({ codigo }) => codigo === 'PROBADO')
    .reduce((suma, { monto }) => suma + monto, 0);
}

describe('cómo baja cada salario con un goce', () => {
  it.each([
    ['sueldo', CONDICION_DE_SUELDO],
    ['mixto', { ...CONDICION_DE_JORNAL, tipoDePago: 'mixto' as const }],
    ['jornal', CONDICION_DE_JORNAL],
  ])('a %s, lo que dice que baja no se paga en una semana gozada; lo que no, sí', (_, condicion) => {
    const pagadas = FORMAS.filter((forma) => pagadoEnLaSemanaGozada(forma, condicion) > 0);

    expect(pagadas).toEqual(FORMAS.filter((forma) => rebajaPorGoce(forma) === 'sin_regla'));
  });

  it('solo lo que se calcula con los días deja registrar el goce sobre una ordinaria que ya lo pagó', () => {
    for (const forma of FORMAS) {
      expect(pagaSinMirarLosDias(forma)).toBe(rebajaPorGoce(forma) !== 'con_sus_dias');
    }
  });

  it('dice el porqué de lo que no se puede rebajar', () => {
    const forma = (cambios: Partial<FormaDeSalario>) => ({
      formaDeCalculo: 'por_dia' as const,
      proporcional: false,
      conCantidad: false,
      ...cambios,
    });
    const partida = { desde: '2026-03-30', hasta: '2026-04-05' };

    expect(motivoSinRebaja(forma({ conCantidad: true }), SEMANA)).toBe('cantidad_fija');
    expect(motivoSinRebaja(forma({ formaDeCalculo: 'formula' }), SEMANA)).toBe('porcentaje_o_formula');
    expect(motivoSinRebaja(forma({ formaDeCalculo: 'monto_mensual' }), partida)).toBe('mes_partido');
    expect(motivoSinRebaja(forma({ formaDeCalculo: 'monto_mensual' }), SEMANA)).toBeNull();
    expect(motivoSinRebaja(forma({ formaDeCalculo: 'monto_fijo' }), partida)).toBeNull();
  });
});

describe('qué baja con un goce', () => {
  it('el salario ordinario y la bonificación voluntaria; la de porcentaje sigue a su base', () => {
    const baja = (naturaleza: ConceptoDeCalculo['naturaleza'], formaDeCalculo: ConceptoDeCalculo['formaDeCalculo']) =>
      bajaConElGoce({ naturaleza, formaDeCalculo });

    expect(baja('salario_ordinario', 'porcentaje')).toBe(true);
    expect(baja('bonificacion_voluntaria', 'monto_mensual')).toBe(true);
    expect(baja('bonificacion_voluntaria', 'porcentaje')).toBe(false);
    expect(baja('comision', 'monto_fijo')).toBe(false);
    expect(baja('especie_alimentos_campo', 'monto_fijo')).toBe(false);
  });
});

describe('lo que una planilla ya pagó y baja con un goce', () => {
  it('es el salario ordinario y la bonificación voluntaria que no es porcentaje', () => {
    const pagado = [
      'salario_ordinario:monto_fijo:false',
      'bonificacion_voluntaria:monto_mensual:true',
      'bonificacion_voluntaria:porcentaje:false',
      'comision:monto_fijo:false',
    ];

    expect(salariosPagadosQueBajan(pagado)).toEqual([
      { formaDeCalculo: 'monto_fijo', proporcional: false, conCantidad: true },
      { formaDeCalculo: 'monto_mensual', proporcional: true, conCantidad: true },
    ]);
  });
});
