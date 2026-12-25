import { beforeEach, describe, expect, it } from 'vitest';
import { ProduccionEsperadaFaltante } from '../../../dominio/errores-de-producciones-esperadas.js';
import { productoDePrueba } from '../../../pruebas/dobles-de-cosechas.js';
import {
  FRIJOL,
  MAIZ,
  armar,
  cicloNuevo,
  configuracion,
  costos,
  producto,
  registrar,
} from '../../../pruebas/escenario-de-cosechas.soporte.js';

const ANOTE = 'anotar la producción esperada y registrarlo otra vez';

const milpa = () => [
  productoDePrueba({ articuloId: MAIZ, precioDeReferencia: '200' }),
  productoDePrueba({
    articuloId: FRIJOL,
    papel: 'coproducto',
    precioDeReferencia: '600',
    costosDeVentaEstimados: '10',
    cuentaEnProduccion: false,
  }),
];

const sinNadaEsperado = () => {
  armar(milpa(), cicloNuevo({ produccionEsperada: null }));
  costos.coproductos = [];
};

const codigos = (cosecha: { avisos: Array<{ codigo: string }> }) => cosecha.avisos.map((aviso) => aviso.codigo);

describe('cosecha con la producción esperada completa', () => {
  beforeEach(() => armar(milpa()));

  it('no avisa nada', async () => {
    const cosecha = await registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] });

    expect(cosecha.avisos).toEqual([]);
  });

  it('el frijol ya cosechado cuenta en los equivalentes de lo ya cosechado: el maíz absorbe lo que queda', async () => {
    costos.coproductos = [{ articuloId: FRIJOL, esperado: '20.0000', cosechado: '20.0000' }];

    const cosecha = await registrar({ renglones: [producto(MAIZ, { cantidad: '10' })] });

    // Pendiente: 100 del maíz y nada del frijol, que ya salió completo: 1 500.00 por 10 entre 100.
    expect(cosecha.costoTotal).toBe('150.00');
  });
});

describe('coproducto que sale primero y sin ninguna producción esperada', () => {
  beforeEach(sinNadaEsperado);

  it('no divide entre cero ni da un costo negativo: cae al acumulado con tope en su valor neto y en el saldo', async () => {
    const cosecha = await registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] });

    // Acumulado: todo el costo a la fecha (1 000.00), pero el frijol vale 2 × 600 menos 10 % = 1 080.00 y el saldo 1 000.00.
    expect(cosecha.costoTotal).toBe('1000.00');
    expect(Number(cosecha.costoTotal)).toBeGreaterThanOrEqual(0);
  });

  it('con poco valor neto, el tope es su valor neto realizable', async () => {
    const cosecha = await registrar({ renglones: [producto(FRIJOL, { cantidad: '1' })] });

    expect(cosecha.costoTotal).toBe('540.00');
  });

  it('avisa que anote la producción esperada, la del principal y la del coproducto', async () => {
    const cosecha = await registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] });

    expect(codigos(cosecha)).toEqual(['sin_produccion_esperada', 'coproducto_sin_produccion_esperada']);
    expect(cosecha.avisos.every((aviso) => aviso.mensaje.includes(ANOTE))).toBe(true);
  });

  it('un coproducto de tan poco valor que cuenta cero equivalentes y sin nada cosechado cuesta cero, no divide entre cero', async () => {
    armar(
      [milpa()[0]!, productoDePrueba({ ...milpa()[1]!, precioDeReferencia: '60' })],
      cicloNuevo({ produccionEsperada: null }),
    );
    costos.coproductos = [];

    const cosecha = await registrar({ renglones: [producto(FRIJOL, { cantidad: '0.0001' })] });

    expect(cosecha.costoTotal).toBe('0.00');
  });

  it('con saldo cero el costo es cero, nunca negativo', async () => {
    costos.costos = { ...costos.costos, saldoCentavos: 0, costoRealCentavos: 0 };

    const cosecha = await registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] });

    expect(cosecha.costoTotal).toBe('0.00');
  });

  it('con bloquear no se acepta y no entra nada a la bodega', async () => {
    configuracion.parametros = { ...configuracion.parametros, sinProduccionEsperada: 'bloquear' };

    await expect(registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] })).rejects.toThrow(
      ProduccionEsperadaFaltante,
    );
  });
});

describe('falta la producción esperada de un coproducto', () => {
  beforeEach(() => {
    armar(milpa());
    costos.coproductos = [];
  });

  it('cae al acumulado y avisa solo del coproducto', async () => {
    const cosecha = await registrar({ renglones: [producto(MAIZ, { cantidad: '10' })] });

    expect(codigos(cosecha)).toEqual(['coproducto_sin_produccion_esperada']);
    expect(cosecha.costoTotal).toBe('1000.00');
  });

  it('con bloquear tampoco se acepta el maíz hasta que se anote', async () => {
    configuracion.parametros = { ...configuracion.parametros, sinProduccionEsperada: 'bloquear' };

    await expect(registrar({ renglones: [producto(MAIZ, { cantidad: '10' })] })).rejects.toThrow(
      ProduccionEsperadaFaltante,
    );
  });

  it('con el costo provisional acumulado no hace falta la esperada y no avisa', async () => {
    configuracion.parametros = { ...configuracion.parametros, costoProvisional: 'acumulado' };

    const cosecha = await registrar({ renglones: [producto(MAIZ, { cantidad: '10' })] });

    expect(cosecha.avisos).toEqual([]);
  });
});

describe('sin producción esperada del principal en un cultivo sin coproductos', () => {
  it('avisa con el costo acumulado y no bloquea por omisión', async () => {
    armar([productoDePrueba({ articuloId: MAIZ })], cicloNuevo({ produccionEsperada: null }));

    const cosecha = await registrar({ renglones: [producto(MAIZ, { cantidad: '10' })] });

    expect(codigos(cosecha)).toEqual(['sin_produccion_esperada']);
  });
});

describe('cosecha sin presupuesto en el ciclo', () => {
  const sinPresupuesto = () => {
    armar(milpa());
    costos.costos.presupuestoTotalCentavos = 0;
  };

  it('avisa que el corte se llevó todo el costo, sin montos', async () => {
    sinPresupuesto();

    const cosecha = await registrar({ renglones: [producto(MAIZ, { cantidad: '10' })] });

    expect(codigos(cosecha)).toEqual(['sin_presupuesto']);
    expect(cosecha.avisos[0]!.mensaje).not.toMatch(/\d/);
  });

  it('no avisa si el presupuesto no cambiaría la cifra: sin costo todavía o con lo esperado ya cosechado', async () => {
    sinPresupuesto();
    costos.costos.costoRealCentavos = 0;
    const sinCosto = await registrar({ renglones: [producto(MAIZ, { cantidad: '10' })] });
    expect(codigos(sinCosto)).not.toContain('sin_presupuesto');

    sinPresupuesto();
    costos.costos.cosechadoQueCuenta = '99999999.0000';
    const pasada = await registrar({ renglones: [producto(MAIZ, { cantidad: '10' })] });
    expect(codigos(pasada)).not.toContain('sin_presupuesto');
  });

  it('con costo provisional acumulado no se esperaba presupuesto: no avisa', async () => {
    sinPresupuesto();
    configuracion.parametros.costoProvisional = 'acumulado';

    const cosecha = await registrar({ renglones: [producto(MAIZ, { cantidad: '10' })] });

    expect(cosecha.avisos).toEqual([]);
  });

  it('sin producción esperada ni presupuesto deja un solo aviso que nombra los dos', async () => {
    armar(milpa(), cicloNuevo({ produccionEsperada: null }));
    costos.costos.presupuestoTotalCentavos = 0;

    const cosecha = await registrar({ renglones: [producto(MAIZ, { cantidad: '10' })] });

    expect(codigos(cosecha)).toEqual(['sin_produccion_esperada']);
    expect(cosecha.avisos[0]!.mensaje).toContain('no tiene presupuesto ni la producción esperada');
    expect(cosecha.avisos[0]!.mensaje).toContain('antes de vender esta cosecha');
  });
});
