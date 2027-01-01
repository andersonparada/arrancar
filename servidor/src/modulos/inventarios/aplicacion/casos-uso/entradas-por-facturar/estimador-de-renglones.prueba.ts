import { describe, expect, it } from 'vitest';
import { huellaDe } from './apoyo.js';
import type { DependenciasDeEntradasPorFacturar } from './dependencias.js';
import { EstimadorDeRenglones, type LineaPorEstimar } from './estimador-de-renglones.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PrecioAnterior } from '../../puertos/entradas-por-facturar.js';

const operador = {} as Operador;

function estimador(anteriores: [string, PrecioAnterior][] = []) {
  return new EstimadorDeRenglones({
    estimacion: {
      consultar: async (_operador: Operador, { combustibles }: { combustibles: unknown[] }) => ({
        regimenDeLaEmpresa: 'general',
        empresaConCredito: true,
        regimenDelProveedor: 'general',
        tasaDeIva: 1200,
        combustibles: combustibles.map(() => ({ idpCentavos: 1_300, ivaExento: false })),
      }),
    },
    precios: { de: async () => new Map(anteriores) },
  } as unknown as DependenciasDeEntradasPorFacturar);
}

const linea = (articuloId: string, monto: string | null, galones?: string): LineaPorEstimar => ({
  renglon: {
    articuloId,
    loteId: null,
    cantidad: 100_000n,
    cantidadEscrita: null,
    unidadEscritaId: null,
    costoTotal: 0n,
  },
  precio: monto ? { monto, precioConIva: true, combustible: galones ? { combustibleId: 'c1', galones } : null } : null,
});

const estimar = (lineas: LineaPorEstimar[], anteriores?: [string, PrecioAnterior][]) =>
  estimador(anteriores).estimar(operador, { fecha: '2026-12-10', proveedorId: 'p1', lineas });

describe('estimar los renglones de «Me llegó»', () => {
  it('usa lo escrito, con el IDP de su combustible, o el precio anterior ya neto', async () => {
    const { lineas } = await estimar(
      [linea('a', '112.00'), linea('diesel', '280.00', '10'), linea('b', null)],
      [['b', { origen: 'ultima_compra', costoUnitario: 25_000_000n }]],
    );

    expect(lineas.map((l) => l.renglon.costoTotal)).toEqual([10_000n, 25_139n, 25_000n]);
    expect(lineas.map((l) => l.estimacion!.origenDelCosto)).toEqual(['escrito', 'escrito', 'ultima_compra']);
    expect(lineas[2]!.estimacion).toMatchObject({ montoEscrito: null, precioConIva: false, ivaEstimado: 3_000n });
  });

  it('sin ningún precio la línea queda sin estimación: nunca costo cero', async () => {
    const { lineas } = await estimar([linea('a', null)]);

    expect(lineas[0]!.estimacion).toBeNull();
  });

  it('rechaza un precio en cero y un IDP que no cabe en el precio', async () => {
    await expect(estimar([linea('a', '0.00')])).rejects.toThrow('mayor que cero');
    await expect(estimar([linea('diesel', '10.00', '10')])).rejects.toThrow('IDP');
  });

  it('la huella no depende de la clave', () => {
    expect(huellaDe({ claveDeIdempotencia: 'x', ...{ a: 1 } })).toBe(
      huellaDe({ claveDeIdempotencia: 'y', ...{ a: 1 } }),
    );
  });
});
