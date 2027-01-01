import { describe, expect, it } from 'vitest';
import type { LineaVendida } from './devolucion-de-venta.js';
import { conElIvaQueRebaja, type FilaYaDevuelta } from './iva-de-la-devolucion.js';

const linea = (lineaId: string, totalCentavos: number, cambios: Partial<LineaVendida> = {}): LineaVendida => ({
  ...{ lineaId, lineaDeComboId: null, descripcion: lineaId, tipo: 'bien', cantidad: 30_000, totalCentavos },
  ...{ claseFiscal: 'gravada', conceptoDeIngresoId: 'maiz', estadoDeDescarga: 'sin_descarga' },
  ...{ devueltaCantidad: 0, devueltaCentavos: 0, salidas: [] },
  ...cambios,
});

/** Devuelve por partes, como van quedando anotadas; dice el IVA de cada devolución. */
function devolverPorPartes(vendidas: LineaVendida[], partes: [string, number][][]) {
  const previas: FilaYaDevuelta[] = [];
  return partes.map((parte, indice) => {
    const yaDevueltas = vendidas.map((una) => ({
      ...una,
      devueltaCentavos: previas.filter((p) => p.lineaId === una.lineaId).reduce((s, p) => s + p.montoCentavos, 0),
    }));
    const filas = parte.map(([lineaId, montoCentavos]) => ({
      ...{ lineaId, montoCentavos, cantidad: 10_000, movimientoDeSalidaId: null, cantidadBase: null },
    }));
    const conIva = conElIvaQueRebaja(yaDevueltas, previas, filas);
    for (const { lineaId, montoCentavos, ivaCentavos } of conIva) {
      previas.push({ devolucionId: String(indice), lineaId, montoCentavos, ivaCentavos: ivaCentavos! });
    }
    return conIva.reduce((suma, fila) => suma + fila.ivaCentavos!, 0);
  });
}

describe('el IVA que rebaja una devolución (D6)', () => {
  it('dos mitades de Q10.00 suman 1.07 y no 1.08', () => {
    expect(devolverPorPartes([linea('a', 1000)], [[['a', 500]], [['a', 500]]])).toEqual([53, 54]);
  });

  it('tres partes de Q3.33, Q3.33 y Q3.34', () => {
    const partes: [string, number][][] = [[['a', 333]], [['a', 333]], [['a', 334]]];

    expect(devolverPorPartes([linea('a', 1000)], partes)).toEqual([36, 35, 36]);
  });

  it('las de antes de anotar el IVA no se tocan: la última absorbe su centavo', () => {
    const previa = { devolucionId: 'vieja', lineaId: 'a', montoCentavos: 500, ivaCentavos: null };
    const fila = { lineaId: 'a', montoCentavos: 500, cantidad: 10_000, movimientoDeSalidaId: null, cantidadBase: null };

    const [ultima] = conElIvaQueRebaja([linea('a', 1000, { devueltaCentavos: 500 })], [previa], [fila]);

    expect(ultima!.ivaCentavos).toBe(53);
  });

  it('con dos conceptos cada uno cierra en cero, y lo exento no rebaja IVA', () => {
    const vendidas = [
      linea('a', 1000),
      linea('b', 1000, { conceptoDeIngresoId: 'otro' }),
      linea('c', 700, { claseFiscal: 'exenta' }),
    ];
    const partes: [string, number][][] = [
      [
        ['a', 500],
        ['c', 700],
      ],
      [['b', 1000]],
      [['a', 500]],
    ];

    const [primera, segunda, tercera] = devolverPorPartes(vendidas, partes);

    // La venta asentó 2.14 de IVA en total.
    expect(primera! + segunda! + tercera!).toBe(214);
  });
});
