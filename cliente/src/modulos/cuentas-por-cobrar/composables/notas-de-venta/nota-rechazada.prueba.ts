import { describe, expect, it } from 'vitest';
import type { NotaRechazada } from '../../servicios/notas-rechazadas.api';
import { estadoDeLaRechazada, motivoIncompleto, opcionesDeDecision } from './nota-rechazada';

const REBAJA: NotaRechazada = {
  ...{ id: 'r', origen: 'nota_de_venta', debito: false, documento: 'A-1', total: '112.00' },
  ...{ faltaConfirmarElMes: false, decision: null, decisiones: ['mantener', 'volver_a_cobrar'] },
  ...{ puedeEmitirOtra: true, enTramite: false, errorDeLaNueva: null, reemplazadaPor: null, avisos: [] },
};

describe('la nota que la SAT rechazó', () => {
  it('nombra cada salida según de qué nota se trate', () => {
    expect(opcionesDeDecision(REBAJA).map((o) => o.texto)).toEqual(['Mantener el descuento', 'Volver a cobrar']);
    const debito: NotaRechazada = { ...REBAJA, debito: true, decisiones: ['mantener', 'sin_efecto'] };
    expect(opcionesDeDecision(debito).map((o) => o.texto)).toEqual(['Mantener el cobro', 'Dejar el cobro sin efecto']);
    const devolucion: NotaRechazada = { ...REBAJA, origen: 'devolucion', decisiones: ['mantener'] };
    expect(opcionesDeDecision(devolucion)[0]!.texto).toBe('Dejar la devolución como está');
  });

  it('dice lo que falta y avisa del mes declarado', () => {
    expect(estadoDeLaRechazada(REBAJA)).toContain('Ya no rebaja el IVA');
    expect(estadoDeLaRechazada({ ...REBAJA, faltaConfirmarElMes: true })).toContain('rectificar');
    expect(estadoDeLaRechazada({ ...REBAJA, enTramite: true })).toContain('esperando');
    expect(estadoDeLaRechazada({ ...REBAJA, reemplazadaPor: 'B-2' })).toBe('La reemplaza la nota B-2.');
  });

  it('pide un motivo de verdad', () => {
    expect(motivoIncompleto('  no ')).not.toBe('');
    expect(motivoIncompleto('El cliente acepta')).toBe('');
  });
});
