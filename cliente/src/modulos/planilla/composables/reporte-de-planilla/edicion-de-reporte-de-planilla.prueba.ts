import { describe, expect, it } from 'vitest';
import type { ColumnaDelReporte } from '../../servicios/reporte-de-planilla.api';
import type { PlanillaDeLista } from '../../servicios/planillas.api';
import {
  agruparColumnas,
  avisoDeImpresion,
  etiquetaDePlanilla,
  mensajeDeImpresion,
  montoDeCelda,
  permisosQueFaltanDelReporte,
  ordenarPlanillas,
  planillaDeLaDireccion,
  puedeImprimirRecibos,
  seImprimenRecibosEnLaFicha,
} from './edicion-de-reporte-de-planilla';

const columna = (codigo: string, tipo: ColumnaDelReporte['tipo']): ColumnaDelReporte => ({
  conceptoId: codigo,
  codigo,
  nombre: codigo,
  tipo,
});
const planilla = (id: string, numero: number, hasta: string): PlanillaDeLista => ({
  id,
  tipo: 'ordinaria',
  numero,
  anio: 2026,
  grupoDePagoId: 'g',
  desde: '2026-12-01',
  hasta,
  fechaDePago: hasta,
  estado: 'calculada',
  totalNeto: null,
});

describe('agrupar las columnas del reporte', () => {
  it('junta las del mismo tipo y respeta el orden', () => {
    const grupos = agruparColumnas([
      columna('SUE', 'ingreso'),
      columna('BON', 'ingreso'),
      columna('IGS', 'descuento'),
      columna('PAT', 'aporte_patronal'),
    ]);
    expect(grupos.map((g) => [g.titulo, g.columnas.length])).toEqual([
      ['Ingresos', 2],
      ['Descuentos', 1],
      ['Aportes de la empresa', 1],
    ]);
  });

  it('sin columnas no hay grupos', () => {
    expect(agruparColumnas([])).toEqual([]);
  });
});

describe('monto de una celda', () => {
  it('devuelve null si el recibo no tiene el concepto', () => {
    expect(montoDeCelda({ SUE: '100.00' }, 'SUE')).toBe('100.00');
    expect(montoDeCelda({ SUE: '100.00' }, 'BON')).toBeNull();
  });
});

describe('orden y etiqueta de las planillas', () => {
  it('las más recientes primero y, a igual fin, el número mayor', () => {
    const orden = ordenarPlanillas([
      planilla('a', 1, '2026-01-07'),
      planilla('b', 3, '2026-12-07'),
      planilla('c', 4, '2026-12-07'),
    ]);
    expect(orden.map((p) => p.id)).toEqual(['c', 'b', 'a']);
  });

  it('la etiqueta lleva número, grupo, período y estado', () => {
    const texto = etiquetaDePlanilla(planilla('a', 5, '2026-12-07'), 'Semanal', (v) => v.slice(5));
    expect(texto).toBe('5-2026 · Ordinaria · Semanal · del 12-01 al 12-07 · Calculada');
  });

  it('sin nombre de grupo lo omite', () => {
    expect(etiquetaDePlanilla(planilla('a', 5, '2026-12-07'), undefined, (v) => v)).not.toContain('undefined');
  });
});

describe('impresión según el estado', () => {
  it('avisa solo si la planilla no es definitiva o está anulada', () => {
    expect(avisoDeImpresion('borrador')).toContain('«PROYECTO»');
    expect(avisoDeImpresion('calculada')).toContain('«PROYECTO»');
    expect(avisoDeImpresion('anulada')).toContain('anulada');
    expect(avisoDeImpresion('aprobada')).toBeNull();
    expect(avisoDeImpresion('pagada')).toBeNull();
  });

  it('una anulada no se imprime', () => {
    expect(puedeImprimirRecibos('anulada')).toBe(false);
    expect(puedeImprimirRecibos('aprobada')).toBe(true);
  });

  it('los códigos conocidos tienen su mensaje y los demás usan el del servidor', () => {
    expect(mensajeDeImpresion('demasiados_impresos_de_planilla', 'x')).toContain('minuto');
    expect(mensajeDeImpresion('demasiados_recibos_para_el_pdf', 'Pida menos recibos.')).toBe('Pida menos recibos.');
    expect(mensajeDeImpresion('planilla_no_imprimible', 'Apruebe la planilla primero.')).toBe(
      'Apruebe la planilla primero.',
    );
    expect(mensajeDeImpresion(undefined, 'Algo falló.')).toBe('Algo falló.');
  });
});

describe('planilla de la dirección', () => {
  const planillas = [planilla('a', 1, '2026-01-07')];
  it('acepta solo una planilla conocida', () => {
    expect(planillaDeLaDireccion('a', planillas)).toBe('a');
    expect(planillaDeLaDireccion(['a'], planillas)).toBe('a');
    expect(planillaDeLaDireccion('z', planillas)).toBeUndefined();
    expect(planillaDeLaDireccion(undefined, planillas)).toBeUndefined();
  });
});

describe('permisosQueFaltanDelReporte', () => {
  it('nombra solo lo que falta', () => {
    const falta = permisosQueFaltanDelReporte((permiso) => permiso === 'planilla.montos.ver');
    expect(falta).toContain('el permiso «Ver reportes de planilla»');
    expect(falta).not.toContain('montos de la planilla');
  });

  it('nombra los dos cuando faltan los dos, y nada si no falta ninguno', () => {
    expect(permisosQueFaltanDelReporte(() => false)).toContain('«Ver montos de la planilla» y «Ver reportes');
    expect(permisosQueFaltanDelReporte(() => true)).toBeNull();
  });
});

describe('«Imprimir recibos» en la ficha de la planilla', () => {
  const conTodo = () => true;

  it('sale con la planilla aprobada o pagada, no antes ni anulada', () => {
    expect(seImprimenRecibosEnLaFicha('aprobada', conTodo)).toBe(true);
    expect(seImprimenRecibosEnLaFicha('pagada', conTodo)).toBe(true);
    for (const estado of ['borrador', 'calculada', 'anulada'] as const) {
      expect(seImprimenRecibosEnLaFicha(estado, conTodo)).toBe(false);
    }
  });

  it('pide los permisos del reporte', () => {
    for (const falta of ['planilla.montos.ver', 'planilla.reportes.ver', 'planilla.planillas.ver']) {
      expect(seImprimenRecibosEnLaFicha('pagada', (permiso) => permiso !== falta)).toBe(false);
    }
  });
});
