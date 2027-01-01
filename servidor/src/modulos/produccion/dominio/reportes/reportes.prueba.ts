import { describe, expect, it } from 'vitest';
import type { VentasDeUnArticulo } from '../../../core/contratos/produccion-reportes.contratos.js';
import { armarCostoYMargen, type ProductoHecho } from './costo-y-margen.js';
import { armarEsperadoContraReal } from './esperado-contra-real.js';
import { armarEstadoDeCosto } from './estado-de-costo.js';
import { armarTopeDelMes } from './tope-del-mes.js';

const split: ProductoHecho = {
  ...{ articuloId: 'split', nombre: 'Banana split', unidad: 'Unidad', seHace: 'al_vender' },
  ...{ buenos: '0', danados: '0', costoCentavos: 0 },
};

const vendido = (cambios: Partial<VentasDeUnArticulo>): VentasDeUnArticulo => ({
  ...{ articuloId: 'split', cantidad: '1.0000', ventaCentavos: 3125, costoCentavos: 2183 },
  ...{ impuestoDePequenoCentavos: 0, cantidadSinCosto: '0.0000', ventaSinCostoCentavos: 0 },
  ...{ cantidadEnCombos: '0.0000', costoEnCombosCentavos: 0, cantidadConsumida: '0.0000' },
  ...cambios,
});

describe('costo y margen (caso C)', () => {
  it('en el régimen general gana 9.42 sobre 31.25', () => {
    const reporte = armarCostoYMargen({ productos: [split], ventas: [vendido({})], verVentas: true });

    expect(reporte.filas).toMatchObject([
      { hecho: '1', costo: '21.83', venta: '31.25', costoVendido: '21.83', ganancia: '9.42', margen: '30.1' },
    ]);
    expect(reporte.columnas.map((c) => c.clave)).not.toContain('impuesto');
  });

  it('como pequeño contribuyente el IVA es costo y quedan 8.80 después del 5 %', () => {
    const ventas = [vendido({ ventaCentavos: 3500, costoCentavos: 2445, impuestoDePequenoCentavos: 175 })];

    const reporte = armarCostoYMargen({ productos: [split], ventas, verVentas: true });

    expect(reporte.filas).toMatchObject([{ ganancia: '10.55', impuesto: '1.75', queda: '8.80' }]);
  });

  it('sin permiso de ventas muestra el costo y ninguna venta; sin ventas en la empresa, ni lo de al vender', () => {
    const sinPermiso = armarCostoYMargen({ productos: [split], ventas: [vendido({})], verVentas: false });
    const apagadas = armarCostoYMargen({ productos: [split], ventas: null, verVentas: false });

    expect(sinPermiso.filas).toMatchObject([{ costo: '21.83' }]);
    expect(sinPermiso.columnas.map((c) => c.clave)).not.toContain('venta');
    expect(apagadas.filas).toEqual([]);
    expect(JSON.stringify(apagadas)).not.toMatch(/venta|vendi/i);
  });
});

const loteA1 = {
  rinde: 'un_producto' as const,
  ...{ numero: 1, fecha: '2026-12-28', producto: 'Mermelada', unidad: 'Unidad' },
  ...{ preparada: '100.0000', buenos: '98.0000', danados: '0.0000' },
  ...{ esperadoCentavos: 130_000, realCentavos: 134_000, perdidoCentavos: 0 },
};

describe('esperado contra real (caso A1)', () => {
  it('la diferencia es 66.00: lo que costó contra lo que debió costar lo que salió', () => {
    const reporte = armarEsperadoContraReal(
      { lotes: [loteA1], ingredientes: [] },
      { verCostos: true, conVentas: true },
    );

    expect(reporte.filas).toMatchObject([{ esperado: '1274.00', real: '1340.00', diferencia: '66.00' }]);
  });

  it('sin ver costos solo van las cantidades', () => {
    const fresa = { nombre: 'Fresa', unidad: 'Libra', esperado: '75', usado: '80', perdido: '0', costoCentavos: 6 };

    const reporte = armarEsperadoContraReal(
      { lotes: [loteA1], ingredientes: [fresa] },
      { verCostos: false, conVentas: false },
    );

    expect(reporte.filas[0]).not.toHaveProperty('real');
    expect(reporte.totales).toBeNull();
    expect(reporte.secciones[0]!.filas).toMatchObject([{ esperado: '75', usado: '80', deMas: '5' }]);
    expect(reporte.secciones[0]!.filas[0]).not.toHaveProperty('costo');
  });
});

describe('estado de costo de producción (caso I)', () => {
  const datos = {
    ...{ insumosCentavos: 113_000, manoDeObraCentavos: 15_000, indirectosCentavos: 6_000 },
    ...{ cambiosDeCostoCentavos: 0, pendienteCentavos: 0, alVenderCentavos: 2_183, conVentas: true },
    sinVenderAlCostoCentavos: 0,
    enProceso: { inicialCentavos: 0, finalCentavos: 0, otrasSalidasCentavos: 0, vendidoCentavos: 0 },
    terminado: { inicialCentavos: 0, finalCentavos: 92_980, vendidoCentavos: 41_020 },
  };

  it('1,361.83 de producción y 432.03 de costo de lo vendido', () => {
    const reporte = armarEstadoDeCosto(datos);

    expect(reporte.filas.at(-1)).toEqual({ concepto: 'Costo total de producción', monto: '1361.83' });
    expect(reporte.secciones[0]!.filas.at(-1)).toEqual({ concepto: 'Costo de lo vendido', monto: '432.03' });
    expect(reporte.secciones[0]!.filas.map((f) => f.concepto)).not.toContain(
      'Menos: otras salidas, netas (pérdidas, donaciones, compras y ajustes)',
    );
  });

  it('lo vendido de lo que estaba en proceso queda en la producción y en el costo de lo vendido', () => {
    const enProceso = { ...datos.enProceso, vendidoCentavos: 600 };

    const reporte = armarEstadoDeCosto({
      ...datos,
      enProceso,
      terminado: { ...datos.terminado, finalCentavos: 92_380 },
    });

    expect(reporte.filas.at(-1)).toMatchObject({ monto: '1361.83' });
    expect(reporte.secciones[0]!.filas.at(-1)).toEqual({ concepto: 'Costo de lo vendido', monto: '438.03' });
  });

  it('lo salido sin venderse que va al costo de ventas sale en su renglón', () => {
    const terminado = { ...datos.terminado, finalCentavos: 91_855 };

    const reporte = armarEstadoDeCosto({ ...datos, terminado, sinVenderAlCostoCentavos: 1_125 });

    expect(reporte.secciones[0]!.filas.slice(-2)).toEqual([
      { concepto: 'Costo de lo vendido', monto: '443.28' },
      { concepto: 'De ello, cambios de costo de lo que salió sin venderse', monto: '11.25' },
    ]);
  });

  it('sin ventas en la empresa no las nombra', () => {
    const reporte = armarEstadoDeCosto({ ...datos, alVenderCentavos: 0, conVentas: false });

    expect(JSON.stringify(reporte)).not.toMatch(/vend/i);
  });
});

describe('tope del mes (caso J)', () => {
  const gasto = (pasado: number) => ({
    manoDeObra: { gastado: 300_000, pasado },
    gastosIndirectos: { gastado: 0, pasado: 0 },
  });

  it('pasados 2,550.00 de 3,000.00 quedan 450.00 sin aviso; pasados 3,200.00, 200.00 de más', () => {
    const dentro = armarTopeDelMes([{ mes: '2026-12', gasto: gasto(255_000) }]);
    const pasado = armarTopeDelMes([{ mes: '2026-12', gasto: gasto(320_000) }]);

    expect(dentro.filas).toMatchObject([{ resto: '450.00', exceso: '0.00', aviso: null }]);
    expect(pasado.filas).toMatchObject([{ exceso: '200.00', aviso: 'Se pasó a los lotes más de lo gastado.' }]);
  });

  it('con el gasto en administración no inventa una cifra', () => {
    const gastoEnOtros = {
      manoDeObra: { gastado: 0, pasado: 100, enOtrosGastos: true },
      gastosIndirectos: { gastado: 0, pasado: 0 },
    };

    const reporte = armarTopeDelMes([{ mes: '2026-12', gasto: gastoEnOtros }]);

    expect(reporte.filas).toMatchObject([{ resto: null, aviso: expect.stringContaining('No se puede comparar') }]);
  });
});
