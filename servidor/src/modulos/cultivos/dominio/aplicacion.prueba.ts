import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Aplicacion } from './aplicacion.js';
import type { DatosDeAplicacion, RenglonDeAplicacionDatos } from './datos-de-aplicacion.js';
import { AplicacionInvalida, AplicacionYaAnulada, FechaDeAplicacionInvalida } from './errores-de-aplicaciones.js';
import { exigirFechaDeAplicacion } from './datos-de-aplicacion.js';

const identidad = () => ({
  id: Identificador.nuevo<'Aplicacion'>(),
  empresaId: Identificador.desde<'Empresa'>(crypto.randomUUID()),
  anio: 2026,
  numero: 1,
});

const renglon = (cambios: Partial<RenglonDeAplicacionDatos> = {}): RenglonDeAplicacionDatos => ({
  articuloId: crypto.randomUUID(),
  loteId: null,
  cantidad: '2.0000',
  cantidadOriginal: '2.0000',
  unidadOriginalId: null,
  movimientoId: crypto.randomUUID(),
  costoCentavos: 1000,
  dosisPorHectarea: null,
  diasDeCarencia: null,
  ...cambios,
});

const datos = (cambios: Partial<DatosDeAplicacion> = {}): DatosDeAplicacion => ({
  cicloId: crypto.randomUUID(),
  localidadId: crypto.randomUUID(),
  laborId: null,
  parcelaId: null,
  fecha: '2026-05-10',
  bodegaId: crypto.randomUUID(),
  documentoDeInventarioId: crypto.randomUUID(),
  rubroId: crypto.randomUUID(),
  aplicador: null,
  responsableTecnico: null,
  areaTratadaCentesimas: null,
  observaciones: null,
  renglones: [renglon()],
  ...cambios,
});

describe('Aplicacion', () => {
  it('suma el costo de los renglones y calcula la carencia con el mayor de los insumos', () => {
    const aplicacion = Aplicacion.registrar(
      identidad(),
      datos({
        renglones: [
          renglon({ costoCentavos: 1000, diasDeCarencia: 7 }),
          renglon({ costoCentavos: 2550, diasDeCarencia: 21 }),
          renglon({ costoCentavos: 5, diasDeCarencia: null }),
        ],
      }),
    );

    expect(aplicacion.costoTotalCentavos).toBe(3555);
    expect(aplicacion.instantanea()).toMatchObject({ carenciaHasta: '2026-05-31', estado: 'vigente' });
  });

  it('sin días de carencia en ningún insumo no hay carencia', () => {
    expect(Aplicacion.registrar(identidad(), datos()).instantanea().carenciaHasta).toBeNull();
  });

  it('exige al menos un insumo y una cantidad mayor que cero', () => {
    expect(() => Aplicacion.registrar(identidad(), datos({ renglones: [] }))).toThrow(AplicacionInvalida);
    expect(() => Aplicacion.registrar(identidad(), datos({ renglones: [renglon({ cantidad: '0' })] }))).toThrow(
      AplicacionInvalida,
    );
  });

  it('no admite un área tratada en cero ni textos vacíos', () => {
    expect(() => Aplicacion.registrar(identidad(), datos({ areaTratadaCentesimas: 0 }))).toThrow(AplicacionInvalida);
    expect(() => Aplicacion.registrar(identidad(), datos({ aplicador: '' }))).toThrow(AplicacionInvalida);
  });

  it('se anula una sola vez, con motivo y no antes de la aplicación', () => {
    const aplicacion = Aplicacion.registrar(identidad(), datos());

    expect(() => aplicacion.anular({ fecha: '2026-05-09', motivo: 'error' })).toThrow(AplicacionInvalida);
    expect(() => aplicacion.anular({ fecha: '2026-05-11', motivo: '  ' })).toThrow(AplicacionInvalida);
    aplicacion.anular({ fecha: '2026-05-11', motivo: ' Se anotó mal ' });
    expect(aplicacion.instantanea()).toMatchObject({
      estado: 'anulada',
      anulacion: { fecha: '2026-05-11', motivo: 'Se anotó mal' },
    });
    expect(() => aplicacion.anular({ fecha: '2026-05-12', motivo: 'otra' })).toThrow(AplicacionYaAnulada);
  });
});

describe('exigirFechaDeAplicacion', () => {
  const limites = { hoy: '2026-06-01', inicio: '2026-01-01' };

  it('acepta hoy y el día de inicio', () => {
    expect(() => exigirFechaDeAplicacion('2026-06-01', limites)).not.toThrow();
    expect(() => exigirFechaDeAplicacion('2026-01-01', limites)).not.toThrow();
  });

  it('rechaza fechas futuras, anteriores al inicio o inexistentes', () => {
    expect(() => exigirFechaDeAplicacion('2026-06-02', limites)).toThrow(FechaDeAplicacionInvalida);
    expect(() => exigirFechaDeAplicacion('2025-12-31', limites)).toThrow(FechaDeAplicacionInvalida);
    expect(() => exigirFechaDeAplicacion('2026-02-30', limites)).toThrow(FechaDeAplicacionInvalida);
  });

  it('sin fecha de inicio de la empresa no hay límite inferior', () => {
    expect(() => exigirFechaDeAplicacion('2020-01-01', { hoy: '2026-06-01', inicio: null })).not.toThrow();
  });
});
