import { describe, expect, it } from 'vitest';
import { revisarCorreccionDeLinea } from './ajuste.js';
import {
  diferenciasDelConteo,
  exigirEnCurso,
  participantesValidos,
  pendientesDe,
  revisarConteoDeUnaLinea,
  type LineaContable,
} from './conteo.js';
import { ConteoInvalido, ConteoNoEnCurso } from './errores-de-conteo.js';
import { AjusteInvalido } from './errores-de-ajuste.js';
import { DocumentoInvalido } from './errores-de-kardex.js';

const linea = (cambios: Partial<LineaContable> = {}): LineaContable => ({
  articuloId: 'a1',
  loteId: null,
  existenciaTeorica: 1_000_000n,
  contado: 1_000_000n,
  ...cambios,
});

describe('exigirEnCurso', () => {
  it('solo un conteo en curso admite acciones', () => {
    expect(() => exigirEnCurso('en_curso')).not.toThrow();
    expect(() => exigirEnCurso('cerrado')).toThrow(ConteoNoEnCurso);
    expect(() => exigirEnCurso('anulado')).toThrow(ConteoNoEnCurso);
  });
});

describe('revisarConteoDeUnaLinea', () => {
  it('acepta cero y limpia la observación', () => {
    expect(revisarConteoDeUnaLinea({ contado: 0n, observacion: '  ' })).toEqual({ contado: 0n, observacion: null });
  });

  it('rechaza lo negativo y una observación muy larga', () => {
    expect(() => revisarConteoDeUnaLinea({ contado: -1n, observacion: null })).toThrow(ConteoInvalido);
    expect(() => revisarConteoDeUnaLinea({ contado: 1n, observacion: 'x'.repeat(301) })).toThrow(DocumentoInvalido);
  });

  it('los participantes caben en 500 caracteres', () => {
    expect(participantesValidos(' Ana ')).toBe('Ana');
    expect(() => participantesValidos('x'.repeat(501))).toThrow(DocumentoInvalido);
  });
});

describe('diferenciasDelConteo', () => {
  const alCerrar = (l: LineaContable) => l.existenciaTeorica;

  it('sin diferencias no devuelve nada', () => {
    expect(diferenciasDelConteo([linea()], alCerrar)).toEqual([]);
  });

  it('un faltante lleva la causa sin_causa_exceptuada y un sobrante, sobrante', () => {
    const diferencias = diferenciasDelConteo(
      [linea({ contado: 900_000n }), linea({ articuloId: 'a2', contado: 1_050_000n })],
      alCerrar,
    );

    expect(diferencias).toEqual([
      { articuloId: 'a1', loteId: null, cantidad: -100_000n, causa: 'sin_causa_exceptuada' },
      { articuloId: 'a2', loteId: null, cantidad: 50_000n, causa: 'sobrante' },
    ]);
  });

  it('lo no contado cuenta como cero', () => {
    const [diferencia] = diferenciasDelConteo([linea({ contado: null })], alCerrar);

    expect(diferencia).toMatchObject({ cantidad: -1_000_000n, causa: 'sin_causa_exceptuada' });
  });

  it('compara con la existencia al cerrar, no con la congelada', () => {
    const diferencias = diferenciasDelConteo([linea({ contado: 900_000n })], () => 900_000n);

    expect(diferencias).toEqual([]);
  });
});

describe('pendientesDe', () => {
  it('cuenta las líneas sin contar', () => {
    expect(pendientesDe([linea(), linea({ contado: null }), linea({ contado: 0n })])).toBe(1);
  });
});

describe('revisarCorreccionDeLinea', () => {
  const sinCosto = { soporteNumero: null, costoTotal: null };

  it('un faltante cambia entre causas de faltante y conserva el soporte', () => {
    const cambio = revisarCorreccionDeLinea(
      { cantidad: -10n },
      { ...sinCosto, causa: 'robo_o_hurto', soporteNumero: ' D-1 ' },
    );

    expect(cambio).toEqual({ causa: 'robo_o_hurto', soporteNumero: 'D-1', costoTotal: null });
  });

  it('un faltante no pasa a sobrante ni lleva costo escrito', () => {
    expect(() => revisarCorreccionDeLinea({ cantidad: -10n }, { ...sinCosto, causa: 'sobrante' })).toThrow(
      AjusteInvalido,
    );
    expect(() =>
      revisarCorreccionDeLinea({ cantidad: -10n }, { ...sinCosto, causa: 'caso_fortuito', costoTotal: 100n }),
    ).toThrow(AjusteInvalido);
  });

  it('un sobrante conserva su causa y acepta un costo no negativo', () => {
    expect(
      revisarCorreccionDeLinea({ cantidad: 10n }, { ...sinCosto, causa: 'sobrante', costoTotal: 0n }),
    ).toMatchObject({
      causa: 'sobrante',
      costoTotal: 0n,
    });
    expect(() => revisarCorreccionDeLinea({ cantidad: 10n }, { ...sinCosto, causa: 'caso_fortuito' })).toThrow(
      AjusteInvalido,
    );
    expect(() =>
      revisarCorreccionDeLinea({ cantidad: 10n }, { ...sinCosto, causa: 'sobrante', costoTotal: -1n }),
    ).toThrow(AjusteInvalido);
  });
});
