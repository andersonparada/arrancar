import { describe, expect, it } from 'vitest';
import { lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import { armarBoleta } from './boleta-de-pago.js';
import { armarConstancia, LEYENDA_DE_LA_CONSTANCIA } from './constancia-de-liquidacion.js';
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
  tipo: 'ordinaria' as const,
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

describe('constancia de liquidación', () => {
  const computo = {
    reciboId: 'r1',
    prestacion: 'aguinaldo',
    periodoDePrestacion: '2025-12-01',
    computoDesde: '2026-02-02',
    computoHasta: '2026-06-14',
    diasComputados: '133.00',
    metodo: 'doceava',
    salarioUsado: '1330.00',
    divisorAnual: 365,
    calculado: '1330.00',
    yaPagado: '10.00',
    yaPagadoPorCondicion: '0.00',
    saldoInicialAl: null,
    yaPagadoPorSaldoInicial: '0.00',
    pendienteDelSaldoInicial: '0.00',
    diasDelSaldoInicial: null,
    diasSuspendidos: null,
    diasDelPromedio: null,
    monto: '1320.00',
  } as unknown as ComputoDeFiniquitoDto;

  it('detalla cada prestación con su período, días, divisor y lo ya pagado', () => {
    const constancia = armarConstancia(reciboDePrueba(), {
      computos: [computo],
      fechaDeFin: '2026-06-14',
      ordinaria: { numero: 7, anio: 2026 },
      version: 3,
    });

    expect(constancia.notas[0]).toContain(
      'Aguinaldo (período desde 2025-12-01): 133.00 días del 2026-02-02 al 2026-06-14',
    );
    expect(constancia.notas[0]).toContain('divisor 365');
    expect(constancia.notas[0]).toContain('ya pagado Q 10.00, a pagar Q 1,320.00');
    expect(constancia.notas.join(' ')).toContain('hasta el 2026-06-14 se pagan en la planilla ordinaria 7/2026');
  });

  it('lo ya pagado por un concepto fijo de la condición se muestra como pagado por condición', () => {
    const constancia = armarConstancia(reciboDePrueba(), {
      computos: [{ ...computo, yaPagado: '100.00', yaPagadoPorCondicion: '60.00' }],
      fechaDeFin: '2026-06-14',
      ordinaria: null,
      version: 3,
    });

    expect(constancia.notas[0]).toContain('ya pagado Q 100.00 (de ello Q 60.00 pagado por condición), a pagar');
  });

  it('una línea ajustada se paga por su monto ajustado, con lo calculado y el motivo', () => {
    const ajustada = lineaDePrueba({
      naturaleza: 'aguinaldo',
      periodoDePrestacion: '2025-12-01',
      monto: '1500.00',
      origen: 'ajuste_manual',
      motivoDeAjuste: 'Acuerdo por escrito con el trabajador',
    });
    const constancia = armarConstancia(reciboDePrueba({ lineas: [ajustada] }), {
      computos: [{ ...computo, monto: '1000.00' }],
      fechaDeFin: '2026-06-14',
      ordinaria: null,
      version: 3,
    });

    expect(constancia.notas[0]).toContain(
      'a pagar Q 1,500.00 (ajustado de Q 1,000.00; motivo: Acuerdo por escrito con el trabajador)',
    );
    expect(constancia.notas[0]).not.toContain('a pagar Q 1,000.00');
  });

  it('cada constancia dice la fecha de fin de su persona y la planilla que de verdad le paga el salario', () => {
    const notaDe = (planillas: Parameters<typeof armarConstancia>[1]['planillas']) =>
      armarConstancia(reciboDePrueba(), {
        computos: [],
        fechaDeFin: '2026-06-05',
        ordinaria: null,
        planillas,
      }).notas.join(' ');

    expect(notaDe([{ tipo: 'complementaria', numero: 7, anio: 2026 }])).toContain(
      'hasta el 05/06/2026 se pagan en la planilla complementaria 7/2026.',
    );
    expect(
      notaDe([
        { tipo: 'ordinaria', numero: 6, anio: 2026 },
        { tipo: 'complementaria', numero: 7, anio: 2026 },
      ]),
    ).toContain('en la planilla ordinaria 6/2026 y en la planilla complementaria 7/2026.');
    expect(notaDe([])).toContain('se pagan aparte, en la planilla de su período.');
  });

  it('lleva siempre la línea fija del embargo judicial y la nota del período anterior sin historial', () => {
    const constancia = armarConstancia(
      reciboDePrueba({ avisos: [{ codigo: 'periodo_anterior_sin_historial', detalle: 'aguinaldo 2024-12-01' }] }),
      {
        computos: [],
        fechaDeFin: '2026-06-14',
        ordinaria: null,
        version: 3,
      },
    );
    const notas = constancia.notas.join(' ');

    expect(notas).not.toContain('retenga lo que ordena el juzgado');
    expect(notas).toContain('se liquida fuera de este documento');
  });

  it('no pide renunciar a nada: la leyenda no dice «nada se me adeuda»', () => {
    expect(LEYENDA_DE_LA_CONSTANCIA).not.toMatch(/nada se me adeuda|renuncio/i);
    expect(LEYENDA_DE_LA_CONSTANCIA).toContain('no significa renunciar');
  });
});
