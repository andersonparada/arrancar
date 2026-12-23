import { describe, expect, it } from 'vitest';
import { ajustesDeRenta, type CuentaParaAjustar } from './ajuste-de-renta-al-cerrar.js';
import {
  AjusteDeRentaInvalido,
  RentaSinRubroParaAjustar,
  RentaSinValorParaAjustar,
} from './errores-de-ajuste-de-renta.js';
import { cuentaDeRentaEnPorcentaje } from './reglas-de-renta-al-cerrar.js';
import { contrato } from './reglas-de-renta.soporte.js';

const porcentaje = contrato({ formaDeRenta: 'especie_porcentaje', porcentajeDeCosecha: '10', periodicidad: null });

function cuenta(entrada: { devengado: string; cosechado: string | null }, cambios: Partial<CuentaParaAjustar> = {}) {
  const calculada = cuentaDeRentaEnPorcentaje(porcentaje, entrada);
  if (!calculada) throw new Error('El contrato de la prueba paga en porcentaje.');
  return {
    cuenta: calculada,
    numeroDeContrato: 1,
    arrendante: 'Juan Pérez',
    articuloId: 'maiz',
    articuloNombre: 'Maíz',
    unidad: 'quintal',
    mesDelUltimoDevengo: '2026-08-01',
    rubroId: 'arrendamiento',
    devengadoEnCentavos: Math.round(Number(entrada.devengado) * 200),
    ultimoValorUnitario: '2.000000',
    valorDeCatalogo: null,
    articuloDistinto: null,
    ...cambios,
  } satisfies CuentaParaAjustar;
}

describe('ajustesDeRenta: lo que se rotula', () => {
  it('lleva el artículo, la unidad y el mes del último devengo para que la pantalla los muestre', () => {
    const [ajuste] = ajustesDeRenta([cuenta({ devengado: '8.0000', cosechado: '50.0000' })], []);

    expect(ajuste).toMatchObject({
      ...{ numeroDeContrato: 1, articuloNombre: 'Maíz', unidad: 'quintal' },
      ...{ mesDelUltimoDevengo: '2026-08-01', precioPropuesto: null, porcentaje: '10' },
    });
  });
});

describe('ajustesDeRenta: lo que sobra', () => {
  it('se revierte al valor promedio de lo devengado, para deshacer lo que se cargó', () => {
    const [ajuste] = ajustesDeRenta([cuenta({ devengado: '8.0000', cosechado: '50.0000' })], []);

    expect(ajuste).toMatchObject({ sentido: 'revertir', cantidad: '-3.0000', valorUnitario: '2.000000' });
    expect(ajuste?.montoCentavos).toBe(-600);
  });

  it('con cosecha cero revierte todo lo devengado', () => {
    const [ajuste] = ajustesDeRenta([cuenta({ devengado: '4.0000', cosechado: null })], []);

    expect(ajuste).toMatchObject({ sentido: 'revertir', cantidad: '-4.0000', montoCentavos: -800 });
  });

  it('un pedido sobre lo que sobra no se acepta: el exceso no se baja', () => {
    const pedido = { contratoId: 'c1', cantidad: '1.0000', motivo: 'x' };

    expect(() => ajustesDeRenta([cuenta({ devengado: '8.0000', cosechado: '50.0000' })], [pedido])).toThrow(
      AjusteDeRentaInvalido,
    );
  });
});

describe('ajustesDeRenta: lo que falta', () => {
  const faltante = () => cuenta({ devengado: '3.0000', cosechado: '50.0000' });

  it('propone devengar todo lo que falta al valor del último devengo', () => {
    const [ajuste] = ajustesDeRenta([faltante()], []);

    expect(ajuste).toMatchObject({
      sentido: 'devengar',
      cantidad: '2.0000',
      cantidadPropuesta: '2.0000',
      motivo: null,
    });
    expect(ajuste?.montoCentavos).toBe(400);
  });

  it('el valor del pedido manda sobre el del último devengo', () => {
    const [ajuste] = ajustesDeRenta([faltante()], [{ contratoId: 'c1', valorUnitario: '3.500000' }]);

    expect(ajuste?.montoCentavos).toBe(700);
  });

  it('se puede bajar con motivo y queda la cantidad propuesta', () => {
    const pedido = { contratoId: 'c1', cantidad: '1.0000', motivo: 'El arrendante aceptó menos' };

    const [ajuste] = ajustesDeRenta([faltante()], [pedido]);

    expect(ajuste).toMatchObject({ cantidad: '1.0000', cantidadPropuesta: '2.0000', motivo: pedido.motivo });
  });

  it('se puede bajar hasta cero con motivo: queda anotado con monto cero, con o sin valor de dónde sacarlo', () => {
    const pedido = { contratoId: 'c1', cantidad: '0', motivo: 'Renta perdonada' };
    const sinValor = cuenta(
      { devengado: '3.0000', cosechado: '50.0000' },
      { ultimoValorUnitario: null, valorDeCatalogo: null },
    );

    const [conValor] = ajustesDeRenta([faltante()], [pedido]);
    const [sinNada] = ajustesDeRenta([sinValor], [pedido]);

    expect(conValor).toMatchObject({
      cantidad: '0.0000',
      cantidadPropuesta: '2.0000',
      montoCentavos: 0,
      motivo: pedido.motivo,
    });
    expect(sinNada).toMatchObject({ cantidad: '0.0000', valorUnitario: '0.000000', montoCentavos: 0 });
  });

  it('bajarlo sin motivo o pasarse de lo propuesto se rechaza', () => {
    const sinMotivo = { contratoId: 'c1', cantidad: '1.0000' };
    const demasiado = { contratoId: 'c1', cantidad: '2.5000', motivo: 'x' };

    expect(() => ajustesDeRenta([faltante()], [sinMotivo])).toThrow('Explique');
    expect(() => ajustesDeRenta([faltante()], [demasiado])).toThrow('no puede pasar del tope');
  });

  it('un contrato sin devengos toma el valor del catálogo y, sin ninguno, pide el valor', () => {
    const sinDevengo = cuenta(
      { devengado: '0.0000', cosechado: '50.0000' },
      { ultimoValorUnitario: null, devengadoEnCentavos: 0 },
    );

    const [ajuste] = ajustesDeRenta([{ ...sinDevengo, valorDeCatalogo: '1.500000' }], []);

    expect(ajuste).toMatchObject({ cantidad: '5.0000', montoCentavos: 750 });
    expect(() => ajustesDeRenta([sinDevengo], [])).toThrow(RentaSinValorParaAjustar);
  });

  it('sin rubro donde cargar la renta se rechaza', () => {
    expect(() => ajustesDeRenta([{ ...faltante(), rubroId: null }], [])).toThrow(RentaSinRubroParaAjustar);
  });

  it('un contrato sin diferencia no lleva ajuste', () => {
    expect(ajustesDeRenta([cuenta({ devengado: '5.0000', cosechado: '50.0000' })], [])).toEqual([]);
  });
});
