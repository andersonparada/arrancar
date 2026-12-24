import { describe, expect, it } from 'vitest';
import type { ContextoDeReglas } from '../plan-de-hecho.js';
import { ReglaDeMovimientoRegistrado } from './bancos-movimientos.js';

const CONTEXTO = { fechaDeInicio: '2026-01-01', aperturaArmadaEn: null } as ContextoDeReglas;

const parte = (montoCentavos: number, nombre?: string) => ({
  conceptoId: nombre ?? 'sin-nombre',
  nombre,
  claveDeSistema: null,
  actividadDeFlujo: 'operacion',
  admiteFactura: false,
  montoCentavos,
});

const glosaDeLaNota = (conceptos: ReturnType<typeof parte>[]) => {
  const plan = new ReglaDeMovimientoRegistrado().planear(
    {
      id: 'evento-1',
      nombre: 'bancos.movimiento_registrado',
      version: 1,
      ocurridoEn: new Date('2026-05-04T12:00:00Z'),
      datos: {
        empresaId: 'e',
        movimientoId: 'mov-1',
        cuentaBancariaId: 'banco-1',
        tipo: 'debito',
        fecha: '2026-05-10',
        montoCentavos: conceptos.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0),
        conceptos,
        marcadoParaCuentasPorPagar: false,
        interesBrutoCentavos: null,
        isrRetenidoCentavos: null,
        beneficiario: null,
        numero: 5,
        chequeId: null,
        transferenciaId: null,
      },
    },
    CONTEXTO,
  );
  return plan.tipo === 'partida' ? plan.partida.glosa : null;
};

describe('la glosa de un movimiento de Bancos', () => {
  it('dice el concepto, sin repetirlo', () => {
    const conceptos = [parte(6_000, 'Comisiones'), parte(3_000, 'Papelería'), parte(1_000, 'Comisiones')];

    expect(glosaDeLaNota(conceptos)).toBe('Nota de débito 5: Comisiones, Papelería');
  });

  it('un evento viejo, sin nombre de concepto, queda como antes', () => {
    expect(glosaDeLaNota([parte(6_000)])).toBe('Nota de débito 5');
  });
});
