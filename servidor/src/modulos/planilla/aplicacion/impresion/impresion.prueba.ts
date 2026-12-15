import { describe, expect, it } from 'vitest';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import { armarBoleta } from './boleta-de-pago.js';
import { hojasDelReporte } from './hojas-del-reporte.js';
import { armarReporteDePlanilla } from './reporte-de-planilla.js';

const sinAportes = { mostrarAportesPatronales: false };
const planilla = {
  numero: 1,
  anio: 2026,
  desde: '2026-03-02',
  hasta: '2026-03-08',
  fechaDePago: '2026-03-08',
  estado: 'aprobada' as const,
  grupo: 'Semanal',
};
const empresa = { nombre: 'Finca', nit: null };

describe('boleta de pago', () => {
  it('separa ingresos y descuentos, con la cantidad por el valor y los montos con miles', () => {
    const boleta = armarBoleta(
      reciboDePrueba({ lineas: [lineaDePrueba({ cantidad: '5.00', valor: '1100.0000', monto: '5500.00' })] }),
      sinAportes,
    );

    expect(boleta.ingresos).toEqual([{ descripcion: 'Jornal', detalle: '5.00 × 1100.00', monto: '5,500.00' }]);
    expect(boleta.descuentos).toEqual([]);
    expect(boleta.numero).toBe('1-2026');
  });

  it('las provisiones y los aportes de la empresa no se muestran, salvo que la empresa lo pida', () => {
    const recibo = reciboDePrueba({
      lineas: [
        ...reciboDePrueba().lineas,
        lineaDePrueba({ id: 'p', conceptoId: 'prov', tipo: 'provision', nombreDelConcepto: 'Aguinaldo' }),
      ],
    });

    expect(armarBoleta(recibo, sinAportes).aportes).toEqual([]);
    const conAportes = armarBoleta(recibo, { mostrarAportesPatronales: true });
    expect(conAportes.aportes.map((fila) => fila.descripcion)).toEqual(['Cuota patronal IGSS']);
  });

  it('omite las líneas que el concepto no manda imprimir y las de monto cero', () => {
    const recibo = reciboDePrueba({
      lineas: [
        lineaDePrueba({ nombreDelConcepto: 'Visible' }),
        lineaDePrueba({ id: 'x', conceptoId: 'oculto', imprimir: false }),
        lineaDePrueba({ id: 'y', conceptoId: 'cero', monto: '0.00' }),
      ],
    });

    expect(armarBoleta(recibo, sinAportes).ingresos.map((fila) => fila.descripcion)).toEqual(['Visible']);
  });

  it('avisa que no se descontó el IGSS al no afiliado y cuando la empresa no cotizó', () => {
    expect(armarBoleta(reciboDePrueba(), sinAportes).notas).toEqual([]);
    expect(armarBoleta(reciboDePrueba({ afiliadoIgss: false, cotizaIgss: false }), sinAportes).notas).toEqual([
      'Trabajador no afiliado al IGSS: no se descontó la cuota laboral.',
    ]);
    expect(armarBoleta(reciboDePrueba({ cotizaIgss: false }), sinAportes).notas).toEqual([
      'La empresa no cotizó al IGSS en este período: no se descontó la cuota laboral.',
    ]);
  });
});

describe('reporte de la planilla', () => {
  const segundo = reciboDePrueba({
    id: 'recibo-2',
    numero: 2,
    trabajadorId: 'trabajador-2',
    nombreDelTrabajador: 'Luis Gómez',
    devengado: '100.10',
    descuentos: '0.00',
    neto: '100.10',
    aportes: '0.00',
    provisiones: '0.00',
    lineas: [lineaDePrueba({ monto: '100.10' })],
  });
  const reporte = armarReporteDePlanilla({ planilla, empresa, recibos: [reciboDePrueba(), segundo] });

  it('pone los conceptos en columnas: ingresos, descuentos y aportes, en ese orden', () => {
    expect(reporte.columnas.map((columna) => columna.codigo)).toEqual(['JORNAL', 'IGSS_LABORAL', 'IGSS_PATRONAL']);
  });

  it('suma en centavos enteros, sin errores de redondeo', () => {
    expect(reporte.totales).toMatchObject({
      devengado: '650.10',
      descuentos: '26.69',
      neto: '623.41',
      montos: { 'concepto-jornal': '650.10', 'concepto-igss': '26.69' },
    });
  });

  it('el Excel trae una fila por recibo más los totales y una hoja de datos', () => {
    const [planillaHoja, datos] = hojasDelReporte(reporte);

    expect(planillaHoja?.filas).toHaveLength(3);
    expect(planillaHoja?.filas.at(-1)).toContain('Totales');
    expect(planillaHoja?.encabezados.slice(4, 7)).toEqual(['Jornal', 'Cuota laboral IGSS', 'Cuota patronal IGSS']);
    expect(datos?.filas[0]).toEqual(['Empresa', 'Finca']);
  });
});
