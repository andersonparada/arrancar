import { describe, expect, it } from 'vitest';
import { liquidarCierre } from './liquidacion-del-cierre.js';
import { preciosDeLaCosecha, precioEnMillonesimasDe, type RenglonConFecha } from './precios-de-la-cosecha.js';

/** Cantidad en unidades enteras y precio en quetzales por unidad. */
function renglon(id: string, datos: { articulo: string; cantidad: number; precio: number | null; fecha: string }) {
  const { articulo, cantidad, precio, fecha } = datos;
  const renglonConFecha: RenglonConFecha = {
    ...{ renglonId: id, cosechaId: `cosecha-${id}`, documentoDeInventarioId: `doc-${id}`, movimientoId: `mov-${id}` },
    ...{ articuloId: articulo, articuloNombre: articulo.toUpperCase(), papel: 'principal', fecha },
    ...{ cantidadEnDiezmilesimas: cantidad * 10_000, costosDeVentaCentesimas: null, costoProvisionalCentavos: 0 },
    valorDeReferenciaCentavos: precio === null ? null : Math.round(cantidad * precio * 100),
  };
  return renglonConFecha;
}

describe('los precios que copiaron las cosechas', () => {
  it('dos cosechas del mismo artículo a precios distintos dan promedio ponderado, rango y la cosecha más reciente', () => {
    const [frijol] = preciosDeLaCosecha([
      renglon('1', { articulo: 'frijol', cantidad: 5, precio: 2, fecha: '2026-09-12' }),
      renglon('2', { articulo: 'frijol', cantidad: 15, precio: 3, fecha: '2026-09-14' }),
    ]);

    expect(frijol).toMatchObject({ cosechas: 2, cantidadEnDiezmilesimas: 200_000, valorEnCentavos: 5_500 });
    expect(frijol?.promedioEnMillonesimas).toBe(2_750_000);
    expect(frijol?.ultimaFecha).toBe('2026-09-14');
    expect(frijol?.rango).toEqual({
      ...{ minimoEnMillonesimas: 2_000_000, maximoEnMillonesimas: 3_000_000 },
      ultimoEnMillonesimas: 3_000_000,
    });
  });

  it('con un mismo precio no hay rango, y los renglones sin precio copiado no cuentan', () => {
    const precios = preciosDeLaCosecha([
      renglon('1', { articulo: 'frijol', cantidad: 5, precio: 2, fecha: '2026-09-12' }),
      renglon('2', { articulo: 'frijol', cantidad: 5, precio: 2, fecha: '2026-09-14' }),
      renglon('3', { articulo: 'maiz', cantidad: 9, precio: null, fecha: '2026-09-14' }),
    ]);

    expect(precios.map((precio) => precio.articuloId)).toEqual(['frijol']);
    expect(precios[0]).toMatchObject({ cosechas: 2, rango: null, promedioEnMillonesimas: 2_000_000 });
  });

  it('el valor de cada artículo es el peso con que la liquidación reparte el costo entre artículos', () => {
    const renglones = [
      renglon('1', { articulo: 'frijol', cantidad: 5, precio: 2, fecha: '2026-09-12' }),
      renglon('2', { articulo: 'frijol', cantidad: 15, precio: 3, fecha: '2026-09-14' }),
      renglon('3', { articulo: 'maiz', cantidad: 10, precio: 4.5, fecha: '2026-09-10' }),
    ];
    const [frijol, maiz] = preciosDeLaCosecha(renglones);
    const costoReal = 10_000;

    const { ajustes } = liquidarCierre({ costoRealCentavos: costoReal, perdidasCentavos: 0, renglones });
    const costoDe = (articulo: string) =>
      ajustes.filter((a) => a.renglon.articuloId === articulo).reduce((suma, a) => suma + a.costoFinalCentavos, 0);

    const total = (frijol?.valorEnCentavos ?? 0) + (maiz?.valorEnCentavos ?? 0);
    expect(costoDe('frijol')).toBe(Math.round((costoReal * (frijol?.valorEnCentavos ?? 0)) / total));
    expect(costoDe('maiz')).toBe(costoReal - costoDe('frijol'));
  });

  it('el precio es el valor entre la cantidad, con la mitad hacia arriba', () => {
    expect(precioEnMillonesimasDe(1_000, 100_000)).toBe(1_000_000);
    expect(precioEnMillonesimasDe(1, 3)).toBe(33_333_333);
    expect(precioEnMillonesimasDe(100, 0)).toBe(0);
  });
});
