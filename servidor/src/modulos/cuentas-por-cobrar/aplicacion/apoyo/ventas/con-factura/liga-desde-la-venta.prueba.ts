import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { FacturaDeUnaVenta } from '../../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { VentaLigada } from '../../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import type { SolicitudDeVentaConFactura } from '../../../dto/venta-con-factura.dto.js';
import { LigaDesdeLaVenta, type DependenciasDeLaLigaDesdeLaVenta } from './liga-desde-la-venta.js';

const linea = (tipo: string, totalCentavos: number, conceptoDeIngresoId: string | null) => ({
  ...{ tipo, totalCentavos, conceptoDeIngresoId },
  claseFiscal: 'gravada',
  esComponenteDeCombo: tipo !== 'combo',
});

/** Un combo de Q112.00 que reparte Q70.00 y Q42.00 entre sus componentes; el combo no dice concepto. */
const conCombo = {
  ventaId: 'v1',
  numero: 'V-1',
  totalCentavos: 11_200,
  lineas: [
    linea('combo', 11_200, null),
    linea('articulo', 7_000, 'maiz'),
    linea('articulo', 4_200, 'maiz'),
    // Un obsequio: su grupo suma cero y no va en la factura ni la impide.
    linea('articulo', 0, null),
    linea('articulo', 0, 'sacos'),
  ],
} as unknown as VentaLigada;

const armar = (visibles: string[], venta: VentaLigada = conCombo) => {
  const facturas: FacturaDeUnaVenta[] = [];
  const liga = new LigaDesdeLaVenta({
    prepararLiga: { ejecutar: async () => ({ ventas: [venta], cargoIds: [], serviciosSinCobrar: false }) },
    facturas: {
      registrar: async (_operador: Operador, factura: FacturaDeUnaVenta) => {
        facturas.push(factura);
        return { documentoId: 'd1', avisos: [] };
      },
    },
    ligas: { visibles: async () => new Set(visibles), paraLigar: async () => [] },
  } as unknown as DependenciasDeLaLigaDesdeLaVenta);
  return { liga, facturas };
};

const pedido = {
  ...{ serie: 'A1', numero: '7', autorizacion: '0f9a7c1e-3b52-4d68-9a41-7c2e5b8d1f03' },
  ...{ total: '112.00', ventasAnotadas: ['v1'] },
} as SolicitudDeVentaConFactura;

describe('ligar desde «Venta con factura»', () => {
  it('de un combo la factura lleva sus componentes, no además la línea del combo', async () => {
    const { liga, facturas } = armar(['v1']);

    await liga.ligar({} as Operador, pedido);

    expect(facturas[0]!.lineas).toMatchObject([{ conceptoDeIngresoId: 'maiz', totalCentavos: 11_200 }]);
  });

  it('no registra renglones que no sumen la factura', async () => {
    const descuadrada = { ...conCombo, lineas: [linea('articulo', 22_400, 'maiz')] } as unknown as VentaLigada;
    const { liga, facturas } = armar(['v1'], descuadrada);

    await expect(liga.ligar({} as Operador, pedido)).rejects.toMatchObject({ codigo: 'venta_no_se_puede_ligar' });
    expect(facturas).toEqual([]);
  });

  it('el mismo concepto en bien y en servicio va en dos renglones: el tipo sale de la venta', async () => {
    const mixta = { ...conCombo, lineas: [linea('articulo', 7_000, 'maiz'), linea('servicio', 4_200, 'maiz')] };
    const { liga, facturas } = armar(['v1'], mixta as unknown as VentaLigada);

    await liga.ligar({} as Operador, pedido);

    expect(facturas[0]!.lineas).toMatchObject([
      { tipo: 'bien', totalCentavos: 7_000 },
      { tipo: 'servicio', totalCentavos: 4_200 },
    ]);
  });

  const sin = { ...conCombo, lineas: [linea('articulo', 11_200, null)] } as unknown as VentaLigada;
  const ajena = { ...sin, oculta: true } as VentaLigada;

  const SU_FACTURA = 'ábrala y use «Registrar su factura», que lo pide.';
  const DESDE_EL_LIBRO = 'registre la factura desde el Libro de ventas, donde se elige.';
  const A_OTRO = 'pida a la persona que administra la empresa o a su contador que registre';

  it.each([
    { caso: 'ambas ventanas', venta: sin, puede: { suFactura: true, libro: true }, texto: SU_FACTURA },
    { caso: 'una venta que no ve', venta: ajena, puede: { suFactura: true, libro: true }, texto: DESDE_EL_LIBRO },
    { caso: 'sin su factura', venta: sin, puede: { suFactura: false, libro: true }, texto: DESDE_EL_LIBRO },
    { caso: 'ninguna ventana', venta: ajena, puede: { suFactura: true, libro: false }, texto: A_OTRO },
  ])('sin concepto, con $caso, manda solo a donde puede entrar', async ({ venta, puede, texto }) => {
    await expect(armar(['v1'], venta).liga.ligar({} as Operador, pedido, { puede })).rejects.toThrow(
      `La venta V-1 se hizo sin concepto de ingreso: ${texto}`,
    );
  });

  it('con «Registrar su factura» al alcance, el rechazo lleva la venta para abrirla', async () => {
    const puede = { suFactura: true, libro: true };

    await expect(armar(['v1'], sin).liga.ligar({} as Operador, pedido, { puede })).rejects.toMatchObject({
      detalles: { ventaId: 'v1' },
    });
    await expect(armar(['v1'], ajena).liga.ligar({} as Operador, pedido, { puede })).rejects.toMatchObject({
      detalles: undefined,
    });
  });

  it('dice si quien factura puede abrir la venta ligada', async () => {
    const ajena = await armar([]).liga.ligar({} as Operador, pedido);

    expect(ajena).toMatchObject({ id: 'v1', numero: 'V-1', documentoDeLibroId: 'd1', visible: false });
  });
});
