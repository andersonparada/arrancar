import { beforeEach, describe, expect, it } from 'vitest';
import { productoDePrueba } from '../../../pruebas/dobles-de-cosechas.js';
import {
  FRIJOL,
  MAIZ,
  OTRO,
  armar,
  cicloNuevo,
  configuracion,
  costos,
  producto,
  registrar,
} from '../../../pruebas/escenario-de-cosechas.soporte.js';

/** El tabaco: la primera es el principal y la segunda, un coproducto que cuenta en la producción (§22.4). */
const PRIMERA = MAIZ;
const SEGUNDA = OTRO;

const tabaco = () => [
  productoDePrueba({ articuloId: PRIMERA, precioDeReferencia: '100' }),
  productoDePrueba({ articuloId: SEGUNDA, papel: 'coproducto', precioDeReferencia: '50', cuentaEnProduccion: true }),
];

const codigos = (cosecha: { avisos: Array<{ codigo: string }> }) => cosecha.avisos.map((aviso) => aviso.codigo);

beforeEach(() => armar(tabaco()));

describe('cosecha de un cultivo con calidades de precio distinto', () => {
  it('suma las calidades en la unidad del principal: (1 000 + 500) entre 100 kg esperados por 40 kg', async () => {
    const cosecha = await registrar({
      renglones: [producto(PRIMERA, { cantidad: '20' }), producto(SEGUNDA, { cantidad: '20' })],
    });

    // Costo unitario provisional: 1 500.00 entre 100 kg = 15.00 por kg; 40 kg cuestan 600.00, por valor relativo 2/3 y 1/3.
    expect(cosecha.costoTotal).toBe('600.00');
    expect(cosecha.renglones.map((renglon) => renglon.costo)).toEqual(['400.00', '200.00']);
  });

  it('no pide la producción esperada de la calidad ni avisa por ella', async () => {
    const cosecha = await registrar({ renglones: [producto(SEGUNDA, { cantidad: '10' })] });

    expect(codigos(cosecha)).not.toContain('coproducto_sin_produccion_esperada');
    expect(codigos(cosecha)).not.toContain('sin_produccion_esperada');
  });

  it('con bloquear tampoco impide cosechar una calidad: su esperada es la del ciclo', async () => {
    configuracion.parametros = { ...configuracion.parametros, sinProduccionEsperada: 'bloquear' };

    await expect(registrar({ renglones: [producto(SEGUNDA, { cantidad: '10' })] })).resolves.toMatchObject({
      estado: 'vigente',
    });
  });

  it('una calidad sola se costea con el costo unitario del ciclo y no por el tope del saldo', async () => {
    const cosecha = await registrar({ renglones: [producto(SEGUNDA, { cantidad: '10' })] });

    // 10 kg a 15.00 por kg; el valor neto de la calidad (10 × 50 = 500.00) es mayor, así que no la topa.
    expect(cosecha.costoTotal).toBe('150.00');
  });

  it('lo ya cosechado de las calidades cuenta como lo cosechado del principal', async () => {
    costos.costos = { ...costos.costos, cosechadoQueCuenta: '40.0000' };

    const cosecha = await registrar({ renglones: [producto(PRIMERA, { cantidad: '20' })] });

    // Quedan 60 kg por cosechar: 1 500.00 entre 60 por 20 kg.
    expect(cosecha.costoTotal).toBe('500.00');
  });

  it('el frijol de la milpa sigue llevando su producción esperada aparte', async () => {
    armar(
      [
        ...tabaco(),
        productoDePrueba({
          articuloId: FRIJOL,
          papel: 'coproducto',
          precioDeReferencia: '200',
          cuentaEnProduccion: false,
        }),
      ],
      cicloNuevo({ produccionEsperada: null }),
    );
    costos.coproductos = [];

    const cosecha = await registrar({ renglones: [producto(PRIMERA, { cantidad: '10' })] });

    expect(codigos(cosecha)).toEqual(['sin_produccion_esperada', 'coproducto_sin_produccion_esperada']);
  });
});
