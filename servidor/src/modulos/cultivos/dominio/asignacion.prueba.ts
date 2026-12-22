import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Asignacion, type DatosDeAsignacion } from './asignacion.js';
import {
  AsignacionDeOtraLocalidad,
  AsignacionInvalida,
  AsignacionMayorQueLaLinea,
  AsignacionYaAnulada,
  ConceptoNoAsignable,
  MovimientoDeJornalesNoAsignable,
} from './errores-de-asignaciones.js';
import { exigirOrigenAsignable, type OrigenAsignable } from './reglas-de-asignacion.js';

const empresaId = Identificador.nuevo<'Empresa'>();

const deLinea = (cambios: Partial<DatosDeAsignacion> = {}): DatosDeAsignacion => ({
  fecha: '2026-12-01',
  fechaDelOrigen: '2026-12-01',
  localidadId: 'loc',
  cicloId: 'ciclo',
  rubroId: 'rubro',
  origen: 'linea_de_compra',
  lineaDeDocumentoId: 'linea',
  documentoDeCompraId: 'documento',
  movimientoBancarioId: null,
  conceptoDeGastoId: 'concepto',
  conceptoBancarioId: null,
  montoCentavos: 12_500,
  ivaNoAcreditableCentavos: 0,
  observaciones: null,
  renta: null,
  ...cambios,
});

const registrar = (datos: DatosDeAsignacion) => Asignacion.registrar({ empresaId, anio: 2026, numero: 1 }, datos);

describe('Asignacion.registrar', () => {
  it('el IVA no acreditable no puede ser negativo ni pasar del monto', () => {
    expect(registrar(deLinea({ ivaNoAcreditableCentavos: 12_500 })).instantanea().ivaNoAcreditableCentavos).toBe(
      12_500,
    );
    expect(() => registrar(deLinea({ ivaNoAcreditableCentavos: 12_501 }))).toThrow(AsignacionInvalida);
    expect(() => registrar(deLinea({ ivaNoAcreditableCentavos: -1 }))).toThrow(AsignacionInvalida);
  });

  it('registra una línea de compra vigente', () => {
    const asignacion = registrar(deLinea());

    expect(asignacion.instantanea().estado).toBe('vigente');
    expect(asignacion.montoTexto).toBe('125.00');
    expect(asignacion.aBolsa).toBe(false);
  });

  it('sin ciclo va a la bolsa común', () => {
    expect(registrar(deLinea({ cicloId: null })).aBolsa).toBe(true);
  });

  it.each([0, -5, 1.5])('rechaza el monto %s', (montoCentavos) => {
    expect(() => registrar(deLinea({ montoCentavos }))).toThrow(AsignacionInvalida);
  });

  it('rechaza un origen de línea con llaves de movimiento', () => {
    expect(() => registrar(deLinea({ movimientoBancarioId: 'mov' }))).toThrow(AsignacionInvalida);
  });

  it('rechaza un movimiento sin su concepto bancario', () => {
    const datos = deLinea({
      origen: 'movimiento_bancario',
      lineaDeDocumentoId: null,
      documentoDeCompraId: null,
      conceptoDeGastoId: null,
      movimientoBancarioId: 'mov',
    });

    expect(() => registrar(datos)).toThrow(AsignacionInvalida);
  });

  it('rechaza observaciones demasiado largas', () => {
    expect(() => registrar(deLinea({ observaciones: 'x'.repeat(301) }))).toThrow(AsignacionInvalida);
  });
});

describe('Asignacion.anular', () => {
  it('anula con motivo y fecha', () => {
    const asignacion = registrar(deLinea());

    asignacion.anular({ fecha: '2026-12-05', motivo: ' error de captura ' });

    expect(asignacion.instantanea().estado).toBe('anulada');
    expect(asignacion.instantanea().anulacion?.motivo).toBe('error de captura');
  });

  it('no se anula dos veces', () => {
    const asignacion = registrar(deLinea());
    asignacion.anular({ fecha: '2026-12-05', motivo: 'x' });

    expect(() => asignacion.anular({ fecha: '2026-12-06', motivo: 'y' })).toThrow(AsignacionYaAnulada);
  });

  it('la fecha no es anterior a la de la asignación', () => {
    expect(() => registrar(deLinea()).anular({ fecha: '2026-11-30', motivo: 'x' })).toThrow(AsignacionInvalida);
  });

  it('exige motivo', () => {
    expect(() => registrar(deLinea()).anular({ fecha: '2026-12-05', motivo: '  ' })).toThrow(AsignacionInvalida);
  });
});

describe('exigirOrigenAsignable', () => {
  const origen: OrigenAsignable = {
    disponibleCentavos: 10_000,
    localidadId: null,
    conceptoNoAsignable: false,
    pagaJornales: false,
  };
  const destino = { localidadId: 'loc', montoCentavos: 10_000 };

  it('acepta asignar todo lo que queda', () => {
    expect(() => exigirOrigenAsignable(origen, destino)).not.toThrow();
  });

  it('rechaza pasar de lo que queda y dice cuánto queda', () => {
    const intento = () => exigirOrigenAsignable(origen, { ...destino, montoCentavos: 10_001 });

    expect(intento).toThrow(AsignacionMayorQueLaLinea);
    expect(intento).toThrow(/100\.00/);
  });

  it('rechaza un concepto marcado como no asignable', () => {
    expect(() => exigirOrigenAsignable({ ...origen, conceptoNoAsignable: true }, destino)).toThrow(ConceptoNoAsignable);
  });

  it('rechaza el pago de jornales', () => {
    expect(() => exigirOrigenAsignable({ ...origen, pagaJornales: true }, destino)).toThrow(
      MovimientoDeJornalesNoAsignable,
    );
  });

  it('un documento de una localidad no se asigna a otra', () => {
    expect(() => exigirOrigenAsignable({ ...origen, localidadId: 'otra' }, destino)).toThrow(AsignacionDeOtraLocalidad);
  });

  it('un documento de la misma localidad sí', () => {
    expect(() => exigirOrigenAsignable({ ...origen, localidadId: 'loc' }, destino)).not.toThrow();
  });
});
