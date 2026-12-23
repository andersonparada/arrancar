import { beforeEach, describe, expect, it } from 'vitest';
import {
  CoproductoSinPrincipalRechazado,
  CosechaDeCicloCerrado,
  PrecioDeReferenciaFaltante,
  SubproductoDeCicloCerrado,
  SubproductoSoloRechazado,
} from '../../../dominio/errores-de-cosechas.js';
import { CiclosCerradosEnMemoria } from '../../../pruebas/dobles-de-aplicaciones.js';
import { productoDePrueba } from '../../../pruebas/dobles-de-cosechas.js';
import {
  FRIJOL,
  MAIZ,
  OTRO,
  armar,
  auxiliar,
  ciclo,
  configuracion,
  costos,
  dependencias,
  producto,
  registrar,
  usarDependencias,
} from '../../../pruebas/escenario-de-cosechas.soporte.js';

const milpa = (cambiosDelFrijol: Partial<Parameters<typeof productoDePrueba>[0]> = {}) => [
  productoDePrueba({ articuloId: MAIZ, precioDeReferencia: '200' }),
  productoDePrueba({
    articuloId: FRIJOL,
    papel: 'coproducto',
    precioDeReferencia: '600',
    cuentaEnProduccion: false,
    ...cambiosDelFrijol,
  }),
];

const rastrojo = (cambios: Partial<Parameters<typeof productoDePrueba>[0]> = {}) =>
  productoDePrueba({
    articuloId: OTRO,
    papel: 'subproducto',
    precioDeReferencia: '10',
    costosDeVentaEstimados: '10',
    cuentaEnProduccion: false,
    ...cambios,
  });

beforeEach(() => armar(milpa()));

describe('cosecha de un coproducto aparte del principal (el frijol de la milpa)', () => {
  it('se registra sola con el costo unitario del principal por su precio relativo y no cuenta en la producción', async () => {
    const cosecha = await registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] });

    expect(cosecha.costoTotal).toBe('56.25');
    expect(auxiliar.filas).toEqual([expect.objectContaining({ origen: 'cosecha', montoCentavos: -5_625 })]);
  });

  it('cuesta lo mismo sola que con el principal, así el resultado no depende de la fecha', async () => {
    const sola = await registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] });
    const junta = await registrar({
      renglones: [producto(MAIZ, { cantidad: '10' }), producto(FRIJOL, { cantidad: '2' })],
    });

    expect(junta.renglones.map((renglon) => renglon.costo)).toEqual(['93.75', '56.25']);
    expect(sola.renglones[0]!.costo).toBe('56.25');
  });

  it('nunca pasa de su valor neto realizable (NIIF Pymes 13.19)', async () => {
    armar(milpa({ costosDeVentaEstimados: '97' }));

    const cosecha = await registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] });

    expect(cosecha.costoTotal).toBe('36.00');
  });

  it('nunca pasa del saldo del ciclo a la fecha', async () => {
    costos.costos = { ...costos.costos, saldoCentavos: 1_000 };

    const cosecha = await registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] });

    expect(cosecha.costoTotal).toBe('10.00');
  });

  it('con valor_neto entra a su valor neto de venta con tope en el saldo', async () => {
    configuracion.parametros = { ...configuracion.parametros, coproductoAparte: 'valor_neto' };

    const cosecha = await registrar({ renglones: [producto(FRIJOL, { cantidad: '1' })] });
    const grande = await registrar({ renglones: [producto(FRIJOL, { cantidad: '5' })] });

    expect(cosecha.costoTotal).toBe('600.00');
    expect(grande.costoTotal).toBe('1000.00');
  });

  it('con rechazar no se acepta sin el principal, pero sí junto con él', async () => {
    configuracion.parametros = { ...configuracion.parametros, coproductoAparte: 'rechazar' };

    await expect(registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] })).rejects.toThrow(
      CoproductoSinPrincipalRechazado,
    );
    await expect(
      registrar({ renglones: [producto(MAIZ, { cantidad: '10' }), producto(FRIJOL, { cantidad: '2' })] }),
    ).resolves.toMatchObject({ estado: 'vigente' });
  });

  it('sin el precio del principal no se puede medir en equivalentes', async () => {
    armar([productoDePrueba({ articuloId: MAIZ }), milpa()[1]!]);

    await expect(registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] })).rejects.toThrow(
      PrecioDeReferenciaFaltante,
    );
  });
});

describe('cosecha de un subproducto aparte (el rastrojo)', () => {
  beforeEach(() => armar([...milpa(), rastrojo()]));

  it('entra a su valor neto y rebaja el saldo del ciclo', async () => {
    const cosecha = await registrar({ renglones: [producto(OTRO, { cantidad: '50' })] });

    expect(cosecha.costoTotal).toBe('450.00');
    expect(auxiliar.filas).toEqual([expect.objectContaining({ origen: 'cosecha', montoCentavos: -45_000 })]);
    expect(cosecha.avisos.map((aviso) => aviso.codigo)).not.toContain('subproducto_sin_saldo');
  });

  it('tiene tope en el saldo a la fecha y avisa subproducto_sin_saldo', async () => {
    costos.costos = { ...costos.costos, saldoCentavos: 10_000 };

    const cosecha = await registrar({ renglones: [producto(OTRO, { cantidad: '50' })] });

    expect(cosecha.costoTotal).toBe('100.00');
    expect(cosecha.avisos.map((aviso) => aviso.codigo)).toContain('subproducto_sin_saldo');
  });

  it('con sin_valor y de poca importancia entra a costo cero pero entra a la bodega', async () => {
    configuracion.parametros = { ...configuracion.parametros, subproductoAparte: 'sin_valor' };
    costos.valor = { totalCentavos: 1_000_000, subproductosCentavos: 0 };

    const cosecha = await registrar({ renglones: [producto(OTRO, { cantidad: '50' })] });

    expect(cosecha.costoTotal).toBe('0.00');
    expect(cosecha.renglones[0]!.cantidad).toBe('50.0000');
    expect(auxiliar.filas).toEqual([]);
  });

  it('con sin_valor y sin precio de referencia se rechaza, porque no se mide la importancia', async () => {
    armar([...milpa(), rastrojo({ precioDeReferencia: null })]);
    configuracion.parametros = { ...configuracion.parametros, subproductoAparte: 'sin_valor' };

    await expect(registrar({ renglones: [producto(OTRO, { cantidad: '50' })] })).rejects.toThrow(
      PrecioDeReferenciaFaltante,
    );
  });

  it('con sin_valor pero importante entra a su valor neto con tope y avisa, no a costo cero', async () => {
    configuracion.parametros = { ...configuracion.parametros, subproductoAparte: 'sin_valor' };
    costos.valor = { totalCentavos: 10_000, subproductosCentavos: 0 };

    const cosecha = await registrar({ renglones: [producto(OTRO, { cantidad: '50' })] });

    expect(cosecha.costoTotal).toBe('450.00');
    expect(auxiliar.filas).toEqual([expect.objectContaining({ origen: 'cosecha', montoCentavos: -45_000 })]);
    expect(cosecha.avisos.map((aviso) => aviso.codigo)).toContain('subproducto_importante');
  });

  it('con sin_valor e importante, el tope del saldo sigue cuidando el costo', async () => {
    configuracion.parametros = { ...configuracion.parametros, subproductoAparte: 'sin_valor' };
    costos.valor = { totalCentavos: 10_000, subproductosCentavos: 0 };
    costos.costos = { ...costos.costos, saldoCentavos: 10_000 };

    const cosecha = await registrar({ renglones: [producto(OTRO, { cantidad: '50' })] });

    expect(cosecha.costoTotal).toBe('100.00');
  });

  it('con rechazar no se acepta solo', async () => {
    configuracion.parametros = { ...configuracion.parametros, subproductoAparte: 'rechazar' };

    await expect(registrar({ renglones: [producto(OTRO, { cantidad: '50' })] })).rejects.toThrow(
      SubproductoSoloRechazado,
    );
  });

  it('el aviso de importancia se mide contra el valor acumulado del ciclo y con el umbral configurado', async () => {
    costos.valor = { totalCentavos: 1_000_000, subproductosCentavos: 0 };

    const poco = await registrar({ renglones: [producto(OTRO, { cantidad: '50' })] });
    configuracion.parametros = { ...configuracion.parametros, umbralSubproductoImportante: 4 };
    const mucho = await registrar({ renglones: [producto(OTRO, { cantidad: '50' })] });

    expect(poco.avisos.map((aviso) => aviso.codigo)).not.toContain('subproducto_importante');
    expect(mucho.avisos.map((aviso) => aviso.codigo)).toContain('subproducto_importante');
  });
});

describe('ciclo cerrado', () => {
  beforeEach(() => armar([...milpa(), rastrojo()]));

  it('un subproducto se rechaza con el aviso de vender directo', async () => {
    usarDependencias({ ...dependencias, ciclos: new CiclosCerradosEnMemoria(ciclo) });

    await expect(registrar({ renglones: [producto(OTRO, { cantidad: '5' })] })).rejects.toThrow(
      'El ciclo ya está cerrado y la empresa no recibe subproductos después del cierre. Véndalo directo como otro ingreso, sin pasarlo por la bodega, o, si el período lo permite, reabra el ciclo (o pida que lo reabran) para incluirlo en su costo.',
    );
    await expect(registrar({ renglones: [producto(OTRO, { cantidad: '5' })] })).rejects.toThrow(
      SubproductoDeCicloCerrado,
    );
  });

  it('un coproducto, un principal o una mezcla siempre piden reabrir el ciclo', async () => {
    usarDependencias({ ...dependencias, ciclos: new CiclosCerradosEnMemoria(ciclo) });

    await expect(registrar({ renglones: [producto(FRIJOL, { cantidad: '2' })] })).rejects.toThrow(
      CosechaDeCicloCerrado,
    );
    await expect(registrar({ renglones: [producto(MAIZ)] })).rejects.toThrow(CosechaDeCicloCerrado);
    await expect(registrar({ renglones: [producto(OTRO, { cantidad: '5' }), producto(MAIZ)] })).rejects.toThrow(
      CosechaDeCicloCerrado,
    );
  });
});
