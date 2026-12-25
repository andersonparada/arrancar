import { describe, expect, it } from 'vitest';
import { cerrarLaBoleta, montoAPagar, type BoletaDelPortal } from './cierre-de-la-boleta.js';
import type { AjusteDePersona } from './datos-de-la-cuota-minima.js';
import { BoletaMenorQueLasCuotas, MotivoDelAjusteRequerido, RecargosInvalidos } from './errores-de-la-boleta.js';
import { deProduccion, repartirElAjuste } from './repartir-el-ajuste.js';

const boleta: BoletaDelPortal = {
  cuotasCentavos: 86830,
  estimadoCentavos: 36560,
  totalCentavos: 123390,
  recargosCentavos: 0,
  toleranciaCentavos: 100,
  motivo: null,
};

describe('la boleta del portal', () => {
  it('el ajuste es la boleta menos los recargos y las cuotas; igual al estimado no pide motivo', () => {
    expect(cerrarLaBoleta(boleta)).toEqual({ ajusteCentavos: 36560, redondeoCentavos: 0, motivo: null });
    const conMora = { ...boleta, totalCentavos: 123890, recargosCentavos: 500 };
    expect(cerrarLaBoleta(conMora).ajusteCentavos).toBe(36560);
  });

  it('distinta del estimado pide motivo, y acepta el ajuste en cero con su motivo', () => {
    const distinta = { ...boleta, totalCentavos: 132856 };
    expect(() => cerrarLaBoleta(distinta)).toThrow(MotivoDelAjusteRequerido);
    expect(cerrarLaBoleta({ ...distinta, motivo: 'Usó el mes completo' }).ajusteCentavos).toBe(46026);
    const sinAjuste = { ...boleta, totalCentavos: 86830 };
    expect(() => cerrarLaBoleta(sinAjuste)).toThrow(MotivoDelAjusteRequerido);
    expect(cerrarLaBoleta({ ...sinAjuste, motivo: 'El portal no lo cobró' }).ajusteCentavos).toBe(0);
  });

  it('sin estimado, cualquier ajuste pide motivo', () => {
    expect(() => cerrarLaBoleta({ ...boleta, estimadoCentavos: null })).toThrow(MotivoDelAjusteRequerido);
  });

  it('menor que las cuotas no se presenta, salvo el redondeo de la tolerancia', () => {
    const sinEstimado = { ...boleta, estimadoCentavos: 0 };
    expect(cerrarLaBoleta({ ...sinEstimado, totalCentavos: 86780 })).toMatchObject({
      ajusteCentavos: 0,
      redondeoCentavos: 50,
    });
    expect(() => cerrarLaBoleta({ ...sinEstimado, totalCentavos: 86729 })).toThrow(BoletaMenorQueLasCuotas);
    expect(() => cerrarLaBoleta({ ...boleta, recargosCentavos: 999999 })).toThrow(RecargosInvalidos);
  });

  it('paga la cifra del portal con los recargos confirmados al pagar', () => {
    const declaracion = { totalCentavos: 123390, boletaCentavos: 123890, recargosCentavos: 500 };
    expect(montoAPagar({ ...declaracion, recargosAlPagarCentavos: 900 }).montoCentavos).toBe(124290);
    const porDebajo = { totalCentavos: 86830, boletaCentavos: 86780, recargosCentavos: 0 };
    expect(montoAPagar({ ...porDebajo, recargosAlPagarCentavos: 0 })).toEqual({
      montoCentavos: 86780,
      redondeoCentavos: 50,
    });
  });
});

const persona = (destino: AjusteDePersona['destino'], ajuste: number, salario: number) =>
  ({ destino, localidadId: 'finca', ajusteCentavos: ajuste, salarioCentavos: salario }) as AjusteDePersona;

describe('el reparto del ajuste confirmado', () => {
  it('va en proporción al estimado y suma exacto', () => {
    const partes = repartirElAjuste(1000, [
      persona('produccion', 200, 1),
      persona('produccion', 100, 1),
      persona('administracion', 100, 1),
    ]);
    expect(partes).toEqual([
      { destino: 'produccion', localidadId: 'finca', montoCentavos: 750 },
      { destino: 'administracion', localidadId: 'finca', montoCentavos: 250 },
    ]);
    expect(deProduccion(partes)).toBe(750);
  });

  it('sin estimado va en proporción al salario', () => {
    const partes = repartirElAjuste(100, [persona('ventas', 0, 1), persona('produccion', 0, 2)]);
    expect(partes.map(({ montoCentavos }) => montoCentavos)).toEqual([33, 67]);
    expect(repartirElAjuste(0, [persona('ventas', 0, 1)])).toEqual([]);
  });
});
