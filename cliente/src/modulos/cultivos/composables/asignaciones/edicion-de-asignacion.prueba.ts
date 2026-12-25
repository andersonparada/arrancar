import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LineaPorAsignar, MovimientoPorAsignar } from '../../servicios/asignaciones.api';
import {
  SIN_DESTINO,
  asignacionNueva,
  centavosDe,
  datosDeAsignacion,
  destinoDe,
  faltaParaAsignar,
  quedariaPorAsignar,
  sinFacturaDe,
  type EdicionDeAsignacion,
  type OrigenElegido,
} from './edicion-de-asignacion';

const linea = (cambios: Partial<LineaPorAsignar> = {}): OrigenElegido => ({
  tipo: 'linea',
  linea: {
    lineaId: 'l1',
    documentoId: 'd1',
    numeroDeLinea: 1,
    documento: 'FAC-1',
    fecha: '2026-12-01',
    proveedorNombre: 'Agro S.A.',
    conceptoId: 'c1',
    conceptoNombre: 'Semilla',
    descripcion: null,
    costo: '500.00',
    asignado: '100.00',
    porAsignar: '400.00',
    sinFactura: false,
    yaContado: null,
    ...cambios,
  },
});

const movimiento: OrigenElegido = {
  tipo: 'movimiento',
  movimiento: {
    movimientoId: 'm1',
    fecha: '2026-12-02',
    cuentaNombre: 'Banco',
    beneficiario: 'Don Pedro',
    referencia: null,
    conceptoId: 'c2',
    conceptoNombre: 'Flete',
    monto: '90.00',
    asignado: '0.00',
    porAsignar: '90.00',
  } satisfies MovimientoPorAsignar,
};

const lista = (cambios: Partial<EdicionDeAsignacion> = {}): EdicionDeAsignacion => ({
  ...asignacionNueva(linea(), SIN_DESTINO),
  cicloId: 'ciclo-1',
  rubroId: 'rubro-1',
  ...cambios,
});

describe('edición de una asignación', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('entiende los montos en quetzales con hasta dos decimales', () => {
    expect(centavosDe('125.5')).toBe(12550);
    expect(centavosDe(' 0.07 ')).toBe(7);
    expect(centavosDe('1.234')).toBeNull();
    expect(centavosDe('abc')).toBeNull();
    expect(centavosDe('')).toBeNull();
    expect(centavosDe('-5')).toBeNull();
  });

  it('ofrece de entrada todo lo que falta y el destino de la vez anterior', () => {
    const previo = { destino: 'bolsa' as const, cicloId: null, localidadId: 'loc', rubroId: 'r' };
    const nueva = asignacionNueva(linea(), previo);
    expect(nueva).toMatchObject({ abierta: true, monto: '400.00', destino: 'bolsa', localidadId: 'loc', rubroId: 'r' });
    expect(destinoDe(nueva)).toEqual(previo);
  });

  it('dice qué falta, en orden', () => {
    expect(faltaParaAsignar(lista({ cicloId: null }))).toContain('ciclo');
    expect(faltaParaAsignar(lista({ destino: 'bolsa' }))).toContain('localidad');
    expect(faltaParaAsignar(lista({ rubroId: null }))).toContain('rubro');
    expect(faltaParaAsignar(lista({ monto: '0' }))).toContain('mayor que cero');
    expect(faltaParaAsignar(lista({ monto: '12.345' }))).toContain('dos decimales');
    expect(faltaParaAsignar(lista())).toBeNull();
  });

  it('no deja asignar más de lo que falta', () => {
    expect(faltaParaAsignar(lista({ monto: '400.01' }))).toContain('pasa de lo que falta');
    expect(faltaParaAsignar(lista({ monto: '400' }))).toBeNull();
  });

  it('calcula lo que queda por asignar', () => {
    expect(quedariaPorAsignar(lista({ monto: '150.25' }))).toBe('249.75');
    expect(quedariaPorAsignar(lista({ monto: 'x' }))).toBeNull();
  });

  it('manda el ciclo o la bolsa, nunca los dos', () => {
    expect(datosDeAsignacion(lista({ monto: '10.5', observaciones: ' flete ' }))).toEqual({
      origen: 'linea_de_compra',
      origenId: 'l1',
      cicloId: 'ciclo-1',
      localidadId: null,
      rubroId: 'rubro-1',
      monto: '10.50',
      observaciones: 'flete',
    });
    const alMovimiento = { ...asignacionNueva(movimiento, SIN_DESTINO), destino: 'bolsa' as const };
    expect(datosDeAsignacion({ ...alMovimiento, cicloId: 'viejo', localidadId: 'loc', rubroId: 'r' })).toMatchObject({
      origen: 'movimiento_bancario',
      origenId: 'm1',
      cicloId: null,
      localidadId: 'loc',
      observaciones: null,
    });
  });

  it('un pago de Bancos siempre es sin factura; una línea, según el libro', () => {
    expect(sinFacturaDe(movimiento)).toBe(true);
    expect(sinFacturaDe(linea())).toBe(false);
    expect(sinFacturaDe(linea({ sinFactura: true }))).toBe(true);
  });
});
