import { describe, expect, it } from 'vitest';
import type { ClaseDeLiquidacion } from './clases-de-liquidacion.js';
import { armarLiquidacionesDeAnulacion, saldoPendienteSinCartera } from './liquidacion-de-anulacion.js';
import type { LiquidacionDeDocumento } from './liquidacion-de-documento.js';

const fila = (clase: ClaseDeLiquidacion, monto: number, cambios: Partial<LiquidacionDeDocumento> = {}) =>
  ({
    id: crypto.randomUUID(),
    empresaId: 'e1',
    documentoId: 'd1',
    momento: 'registro',
    clase,
    monto,
    cuentaBancariaId: null,
    referencia: null,
    motivoSinContraprestacion: null,
    motivo: null,
    ...cambios,
  }) satisfies LiquidacionDeDocumento;

const SIN_ELECCION = { eleccion: null, saldoPendienteSinCartera: 0, tieneBancos: false, esAbono: false };
const devolver = { destinoDelDinero: 'devolver' as const, cuentaBancariaId: null, referencia: null };
const aFavor = { destinoDelDinero: 'saldo_a_favor' as const, cuentaBancariaId: null, referencia: null };

describe('saldoPendienteSinCartera', () => {
  const base = {
    porCobrar: 10000,
    bajasVigentes: 0,
    rebajasDeNotas: 0,
    retencionesVigentes: 0,
    retencionesAlRegistrar: 0,
  };

  it('es lo por cobrar menos bajas, rebajas de notas y retenciones posteriores', () => {
    expect(saldoPendienteSinCartera(base)).toBe(10000);
    expect(saldoPendienteSinCartera({ ...base, bajasVigentes: 3000, rebajasDeNotas: 2000 })).toBe(5000);
    expect(saldoPendienteSinCartera({ ...base, retencionesVigentes: 1500, retencionesAlRegistrar: 500 })).toBe(9000);
  });

  it('las retenciones de la misma transacción no se restan dos veces', () => {
    expect(saldoPendienteSinCartera({ ...base, retencionesVigentes: 500, retencionesAlRegistrar: 500 })).toBe(10000);
  });

  it('una retención del registro que se anula o baja devuelve deuda, sin tope', () => {
    const conEsperada = { ...base, porCobrar: 1_102_000, retencionesAlRegistrar: 18_000 };

    expect(saldoPendienteSinCartera({ ...conEsperada, retencionesVigentes: 0 })).toBe(1_120_000);
    expect(saldoPendienteSinCartera({ ...conEsperada, rebajasDeNotas: 112_000, retencionesVigentes: 16_200 })).toBe(
      991_800,
    );
  });

  it('queda negativo si la cartera recibió de más, y es cero sin nada por cobrar al registrar', () => {
    expect(saldoPendienteSinCartera({ ...base, bajasVigentes: 11800 })).toBe(-1800);
    expect(saldoPendienteSinCartera({ ...base, porCobrar: 0, retencionesAlRegistrar: 500 })).toBe(0);
  });
});

describe('anular una nota cuyo saldo a favor ya entró a la cartera', () => {
  const nota = [fila('saldo_a_favor_sin_cartera', 30000)];
  const deNota = (bajasDeSaldoAFavor: number) =>
    armarLiquidacionesDeAnulacion(nota, { ...SIN_ELECCION, esAbono: true, bajasDeSaldoAFavor });

  it('revierte solo lo que no se ingresó, y en cero no escribe fila', () => {
    expect(deNota(10000).map((f) => f.monto)).toEqual([20000]);
    expect(deNota(30000)).toEqual([]);
  });
});

describe('armarLiquidacionesDeAnulacion', () => {
  it('lo por cobrar sin cartera sale por su saldo pendiente como rebaja', () => {
    const resultado = armarLiquidacionesDeAnulacion([fila('por_cobrar_sin_cartera', 10000)], {
      ...SIN_ELECCION,
      saldoPendienteSinCartera: 7000,
    });
    expect(resultado).toMatchObject([{ clase: 'rebaja_por_cobrar_sin_cartera', monto: 7000, momento: 'anulacion' }]);
  });

  it('sin saldo pendiente no escribe la rebaja', () => {
    expect(armarLiquidacionesDeAnulacion([fila('por_cobrar_sin_cartera', 10000)], SIN_ELECCION)).toEqual([]);
  });

  it('lo sin dinero vuelve con la misma clase y su motivo', () => {
    const original = fila('sin_contraprestacion', 5000, { motivoSinContraprestacion: 'donacion', motivo: 'Iglesia' });
    expect(armarLiquidacionesDeAnulacion([original], SIN_ELECCION)).toMatchObject([
      {
        clase: 'sin_contraprestacion',
        monto: 5000,
        momento: 'anulacion',
        motivoSinContraprestacion: 'donacion',
        motivo: 'Iglesia',
      },
    ]);
  });

  describe('lo recibido de contado', () => {
    const recibido = [
      fila('contado_caja', 3000),
      fila('valores_por_depositar', 2000),
      fila('tarjeta_por_liquidar', 1000),
    ];

    it('sin turno, el efectivo de caja se devuelve por valores por depositar; con turno, por caja', () => {
      const efectivo = [fila('contado_caja', 3000)];
      const sinTurno = armarLiquidacionesDeAnulacion(efectivo, { ...SIN_ELECCION, eleccion: devolver });
      const conTurno = armarLiquidacionesDeAnulacion(efectivo, { ...SIN_ELECCION, eleccion: devolver, conTurno: true });
      expect(sinTurno.map((r) => r.clase)).toEqual(['devuelto_valores_por_depositar']);
      expect(conTurno.map((r) => r.clase)).toEqual(['devuelto_caja']);
    });

    it('sin elección no escribe nada: queda por clasificar', () => {
      expect(armarLiquidacionesDeAnulacion(recibido, SIN_ELECCION)).toEqual([]);
    });

    it('al devolver, el dominio fija la clase según el medio', () => {
      const resultado = armarLiquidacionesDeAnulacion(recibido, {
        ...SIN_ELECCION,
        eleccion: devolver,
        conTurno: true,
      });
      expect(resultado.map((r) => [r.clase, r.monto])).toEqual([
        ['devuelto_caja', 3000],
        ['devuelto_valores_por_depositar', 2000],
        ['reverso_tarjeta_por_liquidar', 1000],
      ]);
    });

    it('al dejarlo a favor, todo suma en una sola fila de saldo a favor sin cartera', () => {
      const resultado = armarLiquidacionesDeAnulacion(recibido, { ...SIN_ELECCION, eleccion: aFavor });
      expect(resultado.map((r) => [r.clase, r.monto])).toEqual([['saldo_a_favor_sin_cartera', 6000]]);
    });

    it('devolver por banco usa la cuenta con que entró o la que se elija', () => {
      const banco = [fila('contado_banco', 4000, { cuentaBancariaId: 'c1' })];
      const contexto = { ...SIN_ELECCION, tieneBancos: true };
      const igual = armarLiquidacionesDeAnulacion(banco, { ...contexto, eleccion: devolver });
      expect(igual[0]).toMatchObject({ clase: 'devuelto_banco', cuentaBancariaId: 'c1' });
      const otra = armarLiquidacionesDeAnulacion(banco, {
        ...contexto,
        eleccion: { ...devolver, cuentaBancariaId: 'c2' },
      });
      expect(otra[0]).toMatchObject({ cuentaBancariaId: 'c2' });
    });

    it('sin Bancos la devolución por banco no lleva cuenta', () => {
      const resultado = armarLiquidacionesDeAnulacion([fila('contado_banco', 4000)], {
        ...SIN_ELECCION,
        eleccion: devolver,
      });
      expect(resultado[0]).toMatchObject({ clase: 'devuelto_banco', cuentaBancariaId: null });
    });

    it('con Bancos y sin cuenta de ningún lado, la pide', () => {
      expect(() =>
        armarLiquidacionesDeAnulacion([fila('contado_banco', 4000)], {
          ...SIN_ELECCION,
          tieneBancos: true,
          eleccion: devolver,
        }),
      ).toThrow(expect.objectContaining({ codigo: 'cuenta_bancaria_requerida' }));
    });

    it('una elección desconocida es un error', () => {
      const rara = { ...devolver, destinoDelDinero: 'regalar' } as never;
      expect(() => armarLiquidacionesDeAnulacion(recibido, { ...SIN_ELECCION, eleccion: rara })).toThrow(
        expect.objectContaining({ codigo: 'eleccion_de_anulacion_invalida' }),
      );
    });
  });

  it('anular una nota escribe las clases de cargo equivalentes sin elegir nada', () => {
    const nota = [
      fila('devuelto_caja', 3000),
      fila('rebaja_por_cobrar_sin_cartera', 2000),
      fila('saldo_a_favor_sin_cartera', 500),
    ];
    const resultado = armarLiquidacionesDeAnulacion(nota, { ...SIN_ELECCION, esAbono: true });
    expect(resultado.map((r) => [r.clase, r.monto])).toEqual([
      ['contado_caja', 3000],
      ['por_cobrar_sin_cartera', 2000],
      ['saldo_a_favor_sin_cartera', 500],
    ]);
  });

  it('anular una nota con saldo a favor lo cancela con la misma clase, nunca como por cobrar', () => {
    const resultado = armarLiquidacionesDeAnulacion([fila('saldo_a_favor_sin_cartera', 20000)], {
      ...SIN_ELECCION,
      esAbono: true,
    });
    expect(resultado.map((r) => [r.clase, r.monto, r.momento])).toEqual([
      ['saldo_a_favor_sin_cartera', 20000, 'anulacion'],
    ]);
  });

  it('ignora lo que ya era una anulación', () => {
    const yaAnulada = fila('contado_caja', 3000, { momento: 'anulacion' });
    expect(armarLiquidacionesDeAnulacion([yaAnulada], { ...SIN_ELECCION, eleccion: devolver })).toEqual([]);
  });
});
