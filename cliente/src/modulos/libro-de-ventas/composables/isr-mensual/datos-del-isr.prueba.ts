import { describe, expect, it } from 'vitest';
import type { FilaDelIsr } from '../../servicios/isr-mensual.api';
import {
  conteoPorVista,
  diasHasta,
  estadoDelVencimiento,
  filasDeLaVista,
  hayIsrPorPagar,
  revisarAnulacionDelPago,
  revisarMarca,
} from './datos-del-isr';

const fila = (clasificacion: FilaDelIsr['clasificacion']) => ({ clasificacion }) as FilaDelIsr;
const filas = [fila('pago_directo'), fila('sujeta_a_retencion'), fila('pago_directo')];

describe('vistas de las facturas', () => {
  it('cada pestaña muestra su clasificación y «todas» muestra todo', () => {
    expect(filasDeLaVista(filas, 'todas')).toHaveLength(3);
    expect(filasDeLaVista(filas, 'pago_directo')).toHaveLength(2);
    expect(filasDeLaVista(filas, 'sujeta_a_retencion')).toHaveLength(1);
  });

  it('cuenta las facturas de cada pestaña', () => {
    expect(conteoPorVista(filas)).toEqual({ todas: 3, sujeta_a_retencion: 1, pago_directo: 2 });
  });

  it('hay ISR por pagar solo si el impuesto no es cero', () => {
    expect(hayIsrPorPagar({ impuestoDelPagoDirecto: '0.00' })).toBe(false);
    expect(hayIsrPorPagar({ impuestoDelPagoDirecto: '150.25' })).toBe(true);
  });
});

describe('vencimiento', () => {
  it('cuenta los días de calendario, también entre meses y años', () => {
    expect(diasHasta('2026-12-15', '2026-12-10')).toBe(5);
    expect(diasHasta('2027-01-02', '2026-12-30')).toBe(3);
    expect(diasHasta('2026-12-10', '2026-12-12')).toBe(-2);
  });

  it('lo pagado no vence', () => {
    const pagado = { id: 'p', pagadoEn: '2026-12-01', numeroDeFormulario: null };
    expect(
      estadoDelVencimiento({ vencimiento: '2026-12-01', impuestoDelPagoDirecto: '10.00', pagado }, '2026-12-20').texto,
    ).toBe('Pagado');
  });

  it('sin ISR por pagar mantiene el plazo de la declaración, sin rojo', () => {
    const sin = (hoy: string) =>
      estadoDelVencimiento({ vencimiento: '2026-11-14', impuestoDelPagoDirecto: '0.00', pagado: null }, hoy);
    expect(sin('2026-11-10')).toEqual({ tono: 'trigo', texto: 'Declaración sin pago: vence en 4 días' });
    expect(sin('2026-11-13').texto).toBe('Declaración sin pago: vence mañana');
    expect(sin('2026-11-14').texto).toBe('Declaración sin pago: vence hoy');
    expect(sin('2026-11-15').tono).toBe('tierra');
    expect(sin('2026-11-15').texto).toContain('vencido');
  });

  it('avisa los días que faltan y marca en rojo lo vencido', () => {
    const vence = (vencimiento: string, hoy: string) =>
      estadoDelVencimiento({ vencimiento, impuestoDelPagoDirecto: '10.00', pagado: null }, hoy);
    expect(vence('2026-12-15', '2026-12-05')).toEqual({ tono: 'campo', texto: 'Vence en 10 días' });
    expect(vence('2026-12-15', '2026-12-13')).toEqual({ tono: 'trigo', texto: 'Vence en 2 días' });
    expect(vence('2026-12-15', '2026-12-14').texto).toBe('Vence mañana');
    expect(vence('2026-12-15', '2026-12-15')).toEqual({ tono: 'rojo', texto: 'Vence hoy' });
    expect(vence('2026-12-15', '2026-12-16').texto).toBe('Venció ayer');
    expect(vence('2026-12-15', '2026-12-20')).toEqual({ tono: 'rojo', texto: 'Venció hace 5 días' });
  });
});

describe('marcar el mes como pagado', () => {
  const hoy = '2026-12-10';

  it('acepta la fecha y deja fuera el formulario vacío', () => {
    expect(revisarMarca({ pagadoEn: '2026-12-09', numeroDeFormulario: '  ' }, hoy)).toEqual({
      marca: { pagadoEn: '2026-12-09' },
    });
    expect(revisarMarca({ pagadoEn: '2026-12-10', numeroDeFormulario: ' 123 ' }, hoy)).toEqual({
      marca: { pagadoEn: '2026-12-10', numeroDeFormulario: '123' },
    });
  });

  it('rechaza la fecha vacía o futura con la forma de corregirlo', () => {
    expect(revisarMarca({ pagadoEn: '', numeroDeFormulario: '' }, hoy)).toEqual({
      errores: { pagadoEn: 'Escoja la fecha en que pagó.' },
    });
    const futura = revisarMarca({ pagadoEn: '2026-12-11', numeroDeFormulario: '' }, hoy);
    expect(futura).toHaveProperty('errores.pagadoEn');
  });

  it('rechaza un número de formulario demasiado largo', () => {
    const largo = revisarMarca({ pagadoEn: '2026-12-10', numeroDeFormulario: 'x'.repeat(41) }, hoy);
    expect(largo).toHaveProperty('errores.numeroDeFormulario');
  });
});

describe('quitar la marca de pagado', () => {
  it('pide el motivo y lo limpia', () => {
    expect(revisarAnulacionDelPago('   ')).toEqual({ errores: { motivo: 'Escriba el motivo.' } });
    expect(revisarAnulacionDelPago(' Me equivoqué de mes ')).toEqual({ motivo: 'Me equivoqué de mes' });
    expect(revisarAnulacionDelPago('x'.repeat(301))).toHaveProperty('errores.motivo');
  });
});
