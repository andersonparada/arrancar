import { describe, expect, it } from 'vitest';
import type { PasoParaAnular } from '../../servicios/vacaciones.api';
import { notaDeLosPasos, pasosEscritos } from './pasos-para-anular';

const planilla = { id: 'p1', numero: 3, anio: 2027, tipo: 'vacaciones' as const };
const pasos: PasoParaAnular[] = [
  { accion: 'anular_pagos', planilla },
  { accion: 'anular_planilla', planilla },
  { accion: 'volver_a_borrador', planilla: { id: null, numero: 4, anio: null, tipo: null } },
];

describe('los pasos para anular unas vacaciones', () => {
  it('van en orden, con el enlace a cada planilla, y terminan en anular', () => {
    const escritos = pasosEscritos(pasos, true);

    expect(escritos.map((p) => p.texto)).toEqual([
      'Anule los pagos de la planilla 3-2027 (vacaciones), en su pestaña «Pagos».',
      'Anule la planilla 3-2027 (vacaciones) con el botón «Anular».',
      'En la planilla número 4, use «Volver a borrador».',
      'Vuelva aquí y use «Anular» en estas vacaciones.',
    ]);
    expect(escritos[0]!.enlace?.ruta).toMatchObject({ params: { planillaId: 'p1' }, query: { pestana: 'pagos' } });
    expect(escritos[2]!.enlace).toBeNull();
  });

  it('el finiquito se nombra como una planilla más y dice por qué estorba', () => {
    const finiquito = { id: 'f', numero: 7, anio: 2027, tipo: 'finiquito' as const };

    const [paso] = pasosEscritos([{ accion: 'anular_planilla', planilla: finiquito }], true);

    expect(paso!.texto).toBe('Anule la planilla 7-2027 (finiquito) con el botón «Anular». Ya restó estos días.');
    expect(paso!.enlace?.ruta).toMatchObject({ params: { planillaId: 'f' } });
  });

  it('la complementaria sin aprobar se descarta, y se dice por qué va antes', () => {
    const planilla = { id: 'c', numero: 8, anio: 2027, tipo: 'complementaria' as const };
    const [paso] = pasosEscritos([{ accion: 'descartar_planilla', planilla }], true);

    expect(paso!.texto).toBe(
      'Descarte la planilla 8-2027 (complementaria), sin aprobar, con el botón «Descartar»: mientras exista, la ordinaria no se anula.',
    );
    expect(paso!.enlace?.texto).toBe('Abrir la planilla');
  });

  it('sin permiso de ver planillas no ofrece enlaces', () => {
    expect(pasosEscritos(pasos, false).every((p) => p.enlace === null)).toBe(true);
  });

  it('solo recuerda recalcular si algo vuelve a borrador', () => {
    expect(notaDeLosPasos(pasos)).toContain('vuelva a calcular');
    expect(notaDeLosPasos(pasos.slice(0, 2))).toBe('');
  });
});
