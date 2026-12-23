import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AbonoDeDescuentoCerrado } from './abonos/errores-de-abono.js';
import type { CierreDelDescuento } from './datos-de-descuento.js';
import { propioDeLaClase } from './datos-de-descuento.soporte.js';
import { DescuentoProgramado } from './descuento-programado.js';

const crear = () =>
  DescuentoProgramado.crear(Identificador.nuevo<'Empresa'>(), {
    datos: {
      trabajadorId: 't1',
      conceptoId: 'c1',
      clase: 'prestamo_de_tercero',
      forma: 'cuota',
      cuotaCentavos: 20_000,
      porcentaje: null,
      montoTotalCentavos: 100_000,
      fechaDeInicio: '2026-03-01',
      juzgado: null,
      expediente: null,
      fechaDeNotificacion: null,
      beneficiarioTerceroId: null,
      autorizacionEscrita: true,
      alcanzaAguinaldoYBono14: false,
      incluyeBonificacion: false,
      alimentosAtrasadosDesde: null,
      ...propioDeLaClase('prestamo_de_tercero'),
    },
    ubicacion: { localidadId: 'loc', grupoDePagoId: 'grupo' },
  });

const ANULACION = { fecha: '2026-03-01', usuarioId: '00000000-0000-4000-8000-000000000001' };

describe('reabrir según la causa del cierre (§37.14)', () => {
  const cerradoCon = (cierre: CierreDelDescuento) => {
    const descuento = crear();
    descuento.terminar('Se cerró por esta causa', cierre);
    return descuento;
  };

  it.each(['abono', 'planilla'] as const)('un cierre por %s se reabre y borra la causa', (causa) => {
    const descuento = cerradoCon({ causa, abonoId: causa === 'abono' ? 'a1' : null });

    descuento.reabrir();

    expect(descuento.instantanea()).toMatchObject({ estado: 'vigente', cierre: null });
  });

  it.each(['condonacion', 'manual'] as const)('un cierre por %s nunca se reabre', (causa) => {
    const descuento = cerradoCon({ causa, abonoId: null });

    expect(() => descuento.reabrir()).toThrow(AbonoDeDescuentoCerrado);
    expect(descuento.instantanea().estado).toBe('terminado');
  });

  it('cada cierre sobrescribe la causa y anular deja la causa anulacion', () => {
    const descuento = crear();
    descuento.anular('Se capturó por error', ANULACION);

    expect(descuento.instantanea().cierre).toEqual({ causa: 'anulacion', abonoId: null });
  });
});
