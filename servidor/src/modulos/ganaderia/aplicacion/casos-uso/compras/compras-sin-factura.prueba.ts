import { describe, expect, it } from 'vitest';
import {
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { CompraDto, FiltroDeCompras } from '../../dto/compra.dto.js';
import { ComprasSinFacturaDelMes } from './compras-sin-factura-del-mes.js';
import { ListarCompras } from './consultar-compras.js';

const operador = operadorDePrueba();
const mes = { desde: '2027-01-01', hasta: '2027-01-31' };

function armar(activos: string[], inicio: string | null = '2027-01-01') {
  const filtros: FiltroDeCompras[] = [];
  const listar = new ListarCompras({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    consultas: {
      listar: async (filtro: FiltroDeCompras) => {
        filtros.push(filtro);
        return [{ fecha: '2027-01-05' }] as CompraDto[];
      },
    },
    inicioContable: { fecha: async () => inicio },
    hato: { reloj: new RelojFijo('2027-02-10') },
  } as never);
  const aviso = new ComprasSinFacturaDelMes(listar, { activosPara: async () => new Set(activos) });
  return { aviso, listar, filtros };
}

describe('compras de ganado sin factura ligada', () => {
  it('pide solo las vigentes, de días anteriores y desde el inicio de la contabilidad', async () => {
    const { listar, filtros } = armar([]);

    await listar.ejecutar(operador, { sinFactura: true });

    expect(filtros).toEqual([{ sinFactura: true, estado: 'vigente', desde: '2027-01-01', hasta: '2027-02-09' }]);
  });

  it('un mes en curso o anterior al inicio de la contabilidad acorta las fechas, no las amplía', async () => {
    const { listar, filtros } = armar([], '2027-01-15');

    await listar.ejecutar(operador, { sinFactura: true, ...mes });
    await listar.ejecutar(operador, { sinFactura: true, desde: '2027-02-01', hasta: '2027-02-28' });

    expect(filtros.map(({ desde, hasta }) => [desde, hasta])).toEqual([
      ['2027-01-15', '2027-01-31'],
      ['2027-02-01', '2027-02-09'],
    ]);
  });

  it('en la revisión del mes avisa cuántas son de ese mes', async () => {
    const { aviso, filtros } = armar(['libro-de-compras']);

    expect(await aviso.ejecutar(operador, mes)).toMatchObject([{ cantidad: 1, montoCentavos: null }]);
    expect(filtros).toMatchObject([mes]);
  });

  it('sin Libro de compras no responde', async () => {
    expect(await armar([]).aviso.ejecutar(operador, mes)).toBeNull();
  });
});
