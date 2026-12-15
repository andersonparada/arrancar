import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CargoDeDepreciacion } from '../../servicios/cargos-de-depreciacion.api';
import { resumenDeAnulacionDeCargo, resumenDeCargo, tituloDeCargo } from './detalles-de-cargo';

const cargo: CargoDeDepreciacion = {
  id: 'x',
  activoFijoId: 'a',
  activoCodigo: 'TRC-1',
  activoDescripcion: 'Tractor',
  mes: '2026-11-01',
  fecha: '2026-11-30',
  localidadId: 'l',
  cicloId: null,
  cicloCodigo: null,
  rubroId: 'r',
  rubroNombre: 'Preparación de tierra',
  monto: '500.00',
  forma: 'automatica',
  estado: 'vigente',
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  avisos: [],
};

beforeEach(() => setActivePinia(createPinia()));

describe('detalles de un cargo por depreciación', () => {
  it('titula con el activo y muestra el destino', () => {
    expect(tituloDeCargo(cargo)).toBe('TRC-1 · Tractor');
    const detalles = resumenDeCargo(cargo, 'La Finca');
    expect(detalles.find((d) => d.etiqueta === 'Cargado a')?.valor).toBe('Bolsa común de la localidad');
  });

  it('el anulado muestra su motivo', () => {
    const anulado = { ...cargo, estado: 'anulado' as const, motivoDeAnulacion: 'Error' };
    expect(resumenDeCargo(anulado, 'La Finca').at(-1)).toMatchObject({ valor: 'Error' });
  });

  it('dice qué pasa al anular según el destino', () => {
    expect(resumenDeAnulacionDeCargo(cargo)).toMatch(/bolsa común/);
    expect(resumenDeAnulacionDeCargo({ ...cargo, cicloCodigo: 'PAP-1' })).toMatch(/ciclo PAP-1/);
  });
});
