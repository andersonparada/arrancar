import { describe, expect, it } from 'vitest';
import { GeneradorPdfkitDeRecibos } from '../../infraestructura/pdf/generador-pdfkit-de-recibos.js';
import { paginasDelPdf } from '../../../core/impresion/pdf/texto-del-pdf.soporte.js';
import { POLITICA_POR_OMISION, lineaDePrueba, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import { armarBoleta } from './boleta-de-pago.js';

const computo = {
  reciboId: reciboDePrueba().id,
  prestacion: 'bono_14',
  periodoDePrestacion: '2026-07-01',
  computoDesde: '2026-07-01',
  computoHasta: '2027-06-30',
  diasComputados: '365.00',
  metodo: 'doceava',
  baseDeLaVentana: '44805.80',
  salarioUsado: '3733.82',
  calculado: '3733.82',
  yaPagado: '500.00',
  monto: '3233.82',
  cerradoAlCorte: false,
  diasSuspendidos: null,
  suspendidosDelPeriodo: 0,
  suspensionPorDeclarar: false,
} as ComputoDeFiniquitoDto;

const linea = (monto: string) =>
  lineaDePrueba({ naturaleza: 'bono_14', periodoDePrestacion: '2026-07-01', nombreDelConcepto: 'Bono 14', monto });
const recibo = (monto = '3233.82') =>
  reciboDePrueba({ lineas: [linea(monto)], avisos: [], cotizaIgss: false, afiliadoIgss: false });

const boletaDe = (monto?: string) =>
  armarBoleta(recibo(monto), { mostrarAportesPatronales: false, detalle: [], computos: [computo] });

describe('el recibo de Bono 14', () => {
  it('dice el período que paga, cómo se calculó y lo ya pagado, sin hablar de la cuota del IGSS', () => {
    const { prestacion, notas } = boletaDe();

    expect(prestacion).toMatchObject({
      titulo: 'RECIBO DE BONO 14',
      periodo: { desde: '2026-07-01', hasta: '2027-06-30' },
      leyenda: 'Recibí el Bono 14 del 01/07/2026 al 30/06/2027.',
    });
    expect(prestacion!.cuenta).toContainEqual({ descripcion: 'Días suspendidos', detalle: 'Ninguno', monto: '' });
    expect(prestacion!.cuenta).toContainEqual({ descripcion: 'Ya pagado', detalle: '', monto: '500.00' });
    expect(notas).toEqual([]);
  });

  it('a sueldo fijo no dice «Ninguno» si estuvo suspendido', () => {
    const conSueldo = { ...computo, metodo: 'salario_vigente' as const, suspendidosDelPeriodo: 84 };
    const opciones = { mostrarAportesPatronales: false, detalle: [], computos: [conSueldo] };

    expect(armarBoleta(recibo(), opciones).prestacion!.cuenta).toContainEqual({
      descripcion: 'Días suspendidos',
      detalle: '84 (no bajan este pago)',
      monto: '',
    });
  });

  it('si la empresa ajustó lo calculado, lo dice para que la cuenta cuadre', () => {
    expect(boletaDe('3000.00').prestacion!.cuenta.at(-1)).toMatchObject({
      descripcion: 'Ajustado a mano por la empresa',
      monto: '3,000.00',
    });
  });

  it('en el PDF sale con su título, el período, la firma o huella y sin días pagados', async () => {
    const pdf = await new GeneradorPdfkitDeRecibos().generar({
      empresa: { nombre: 'Finca La Esperanza', nit: null },
      planilla: {
        numero: 7,
        anio: 2027,
        desde: '2027-07-09',
        hasta: '2027-07-09',
        fechaDePago: '2027-07-09',
        estado: 'aprobada',
        tipo: 'bono_14',
        grupo: 'Semanal',
      },
      recibos: [recibo()],
      politica: POLITICA_POR_OMISION,
      prestaciones: [computo],
    });
    const texto = paginasDelPdf(pdf).flat().join('\n');

    for (const esperado of [
      'RECIBO DE BONO 14',
      'Período que paga',
      '01/07/2026 al 30/06/2027',
      'Cómo se calculó',
      'Firma o huella del trabajador',
    ]) {
      expect(texto).toContain(esperado);
    }
    expect(texto).not.toContain('Días pagados');
    expect(texto).not.toContain('IGSS');
  });
});
