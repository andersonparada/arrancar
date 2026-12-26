import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Planilla } from '../../servicios/planillas.api';
import { detallesDeLaFicha, detallesDeLaTarjeta, nombreDelTipoDePlanilla } from './detalles-de-planilla';

const planilla = (datos: Partial<Planilla> = {}): Planilla =>
  ({
    numero: 5,
    anio: 2026,
    tipo: 'ordinaria',
    desde: '2026-12-01',
    hasta: '2026-12-15',
    fechaDePago: '2026-12-15',
    fechaDeDevengo: '2026-12-15',
    mesDeSeguridadSocial: '2026-12-01',
    estado: 'borrador',
    calculadaEn: null,
    aprobadaEn: null,
    anuladaEn: null,
    motivoBajoMinimo: null,
    motivoSinDocumento: null,
    motivoDeAnulacion: null,
    totalNeto: null,
    ...datos,
  }) as Planilla;

describe('detalles de la planilla', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('la tarjeta muestra el neto solo si el servidor lo mandó', () => {
    const sin = detallesDeLaTarjeta(planilla(), 'Quincenal').map((d) => d.etiqueta);
    expect(sin).toEqual(['Grupo de pago', 'Período', 'Pago previsto']);
    const con = detallesDeLaTarjeta(planilla({ totalNeto: '1500.00' }), 'Quincenal').map((d) => d.etiqueta);
    expect(con).toContain('Neto');
  });

  it('la ficha dice qué planilla es y suma lo que ya pasó con sus motivos', () => {
    const borrador = detallesDeLaFicha(planilla(), 'Quincenal');
    expect(borrador[0]?.valor).toBe('5-2026 · Ordinaria');
    expect(borrador.map((d) => d.etiqueta)).not.toContain('Aprobada');
    const aprobada = detallesDeLaFicha(
      planilla({ aprobadaEn: '2026-12-16T10:00:00Z', motivoBajoMinimo: 'Trabaja medio tiempo' }),
      'Quincenal',
    );
    expect(aprobada.map((d) => d.etiqueta)).toEqual(
      expect.arrayContaining(['Aprobada', 'Motivo: salario bajo el mínimo']),
    );
  });

  it('separa el pago previsto del día en que se entregó', () => {
    const etiquetas = (datos: Partial<Planilla>) =>
      detallesDeLaFicha(planilla(datos), 'Quincenal').map((d) => d.etiqueta);

    expect(etiquetas({})).toContain('Pago previsto');
    expect(etiquetas({})).not.toContain('Pagada el');
    expect(etiquetas({ entrega: { fecha: '2026-12-17', varias: false } })).toContain('Pagada el');
    expect(etiquetas({ entrega: { fecha: '2026-12-18', varias: true } })).toContain('Última entrega');
  });

  it('nombra los tipos', () => {
    expect(nombreDelTipoDePlanilla('bono_14')).toBe('Bono 14');
  });
});
