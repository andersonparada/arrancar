import { describe, expect, it } from 'vitest';
import { analizarFormula } from '../formula/analizador.js';
import { NATURALEZAS, type Naturaleza } from '../naturalezas.js';
import {
  CATALOGO,
  CONDICION_DE_SUELDO,
  asignadoDe,
  conceptoDe,
  entradaDeEjemplo,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { ConceptoDeCalculo } from './entrada.js';

/*
 * PL-8d (§37.17, punto 5): lo «devengado» de porcentajes y fórmulas no suma el reintegro ni la condonación; las bases del
 * IGSS y del ISR sí suman la condonación.
 */

const MARZO = { desde: '2026-03-01', hasta: '2026-03-31' };

const propio = (naturaleza: Naturaleza, cambios: Partial<ConceptoDeCalculo>): ConceptoDeCalculo => ({
  ...conceptoDe('sueldo_ordinario'),
  id: 'propio',
  codigo: 'PROPIO',
  claveDeSistema: null,
  naturaleza,
  tipo: NATURALEZAS[naturaleza].tipo,
  afectaciones: NATURALEZAS[naturaleza].afectaciones,
  formaDeCalculo: 'porcentaje',
  valor: '5.0000',
  baseDePorcentaje: 'devengado',
  ...cambios,
});

const enFormula = { formaDeCalculo: 'formula' as const, baseDePorcentaje: null, valor: null };

function recibo(concepto: ConceptoDeCalculo | null) {
  // Sin la bonificación incentivo: lo devengado es el salario de Q3,000, la condonación y el reintegro.
  const conceptos = concepto === null ? CATALOGO : [...CATALOGO, concepto];
  const monto = (conceptoId: string, valor: string) =>
    novedadDe({ fecha: '2026-03-20', clase: 'monto', conceptoId, cantidad: null, monto: valor, id: conceptoId });
  const asignados = [asignadoDe('sueldo_ordinario')];
  if (concepto !== null) asignados.push({ concepto, valor: null, cantidad: null, consentimientoEn: null });
  return reciboDe(
    entradaDeEjemplo({
      conceptos,
      parametros: { ...entradaDeEjemplo().parametros, bonificacionIncentivoMensual: '0.00' },
      tramos: [tramoDe(MARZO, { ...CONDICION_DE_SUELDO, salarioBase: 300_000 }, asignados)],
      novedades: [
        monto('condonacion_de_deuda', '1000.00'),
        monto('condonacion_aplicada', '1000.00'),
        monto('reintegro_de_descuento', '300.00'),
      ],
    }),
  );
}

const delPropio = (concepto: ConceptoDeCalculo) => recibo(concepto).lineas.find((l) => l.codigo === 'PROPIO')?.monto;

describe.each(['otro_descuento_voluntario', 'bonificacion_voluntaria'] as const)(
  'con %s al 5 por ciento',
  (naturaleza) => {
    it('sobre lo devengado no suma el reintegro ni la condonación', () => {
      expect(delPropio(propio(naturaleza, {}))).toBe(15_000);
    });

    it('en una fórmula, la variable devengado tampoco', () => {
      const formula = analizarFormula('devengado * 0.05');
      expect(delPropio(propio(naturaleza, { ...enFormula, formula }))).toBe(15_000);
    });

    it('con la base «conceptos» la empresa sí puede contar la condonación', () => {
      const concepto = propio(naturaleza, {
        baseDePorcentaje: 'conceptos',
        conceptosBaseIds: ['sueldo_ordinario', 'condonacion_de_deuda'],
      });
      expect(delPropio(concepto)).toBe(20_000);
    });
  },
);

describe('las bases de ley y el total', () => {
  it('el IGSS se calcula con la condonación y sin el reintegro, y el total del recibo no cambia', () => {
    const calculado = recibo(null);

    expect(calculado.bases.seguridadSocial).toBe(400_000);
    expect(calculado.devengado).toBe(430_000);
  });
});
