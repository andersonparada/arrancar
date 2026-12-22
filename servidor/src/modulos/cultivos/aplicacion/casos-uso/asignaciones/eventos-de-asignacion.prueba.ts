import { describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Asignacion, type DatosDeAsignacion } from '../../../dominio/asignacion.js';
import { datosDeEventoDeAsignacion } from './dependencias-de-asignaciones.js';

const datos = (cambios: Partial<DatosDeAsignacion> = {}): DatosDeAsignacion => ({
  fecha: '2026-12-01',
  fechaDelOrigen: '2026-11-20',
  localidadId: 'loc',
  cicloId: null,
  rubroId: 'rubro',
  origen: 'linea_de_compra',
  lineaDeDocumentoId: 'linea',
  documentoDeCompraId: 'documento',
  movimientoBancarioId: null,
  conceptoDeGastoId: 'concepto',
  conceptoBancarioId: null,
  montoCentavos: 112_000,
  ivaNoAcreditableCentavos: 12_000,
  observaciones: null,
  renta: null,
  ...cambios,
});

const eventoDe = (cambios: Partial<DatosDeAsignacion> = {}) => {
  const empresaId = Identificador.nuevo<'Empresa'>();
  const asignacion = Asignacion.registrar({ empresaId, anio: 2026, numero: 1 }, datos(cambios));
  return datosDeEventoDeAsignacion({ empresaId: empresaId.valor, ciclo: null, asignacion });
};

describe('el evento de una asignación', () => {
  it('parte lo asignado en la base y el IVA no acreditable, y dice de qué documento viene', () => {
    expect(eventoDe()).toMatchObject({
      ...{ montoCentavos: 112_000, baseCentavos: 100_000, ivaNoAcreditableCentavos: 12_000 },
      ...{ origenDocumentoId: 'documento', aBolsa: true },
    });
  });

  it('un movimiento de Bancos lleva todo como base', () => {
    const evento = eventoDe({
      ...{ origen: 'movimiento_bancario', lineaDeDocumentoId: null, documentoDeCompraId: null },
      ...{ conceptoDeGastoId: null, movimientoBancarioId: 'mov', conceptoBancarioId: 'concepto-b' },
      ...{ ivaNoAcreditableCentavos: 0 },
    });

    expect(evento).toMatchObject({ baseCentavos: 112_000, ivaNoAcreditableCentavos: 0, origenDocumentoId: 'mov' });
  });
});
