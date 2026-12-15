import { describe, expect, it } from 'vitest';
import {
  impedimentosParaAnular,
  mensajeDeReaperturaVetada,
  motivoDeAnulacionPorReapertura,
  type CargoVigenteDelMes,
} from './reglas-de-reapertura.js';

function cargo(cambios: Partial<CargoVigenteDelMes> = {}): CargoVigenteDelMes {
  return {
    cargoId: 'c1',
    activoCodigo: 'AF-1',
    activoDescripcion: 'Tractor',
    localidadId: 'l1',
    localidadNombre: 'Finca Norte',
    cicloId: 'y1',
    cicloCodigo: 'MAIZ-1',
    cicloEstado: 'en_curso',
    cicloFechaDeCierre: null,
    montoCentavos: 12_550,
    repartoMes: null,
    ...cambios,
  };
}

describe('impedimentosParaAnular', () => {
  it('no hay impedimentos con ciclos abiertos y bolsa sin repartir', () => {
    expect(impedimentosParaAnular([cargo(), cargo({ cicloId: null, cicloCodigo: null, cicloEstado: null })])).toEqual(
      [],
    );
  });

  it('un ciclo cerrado nombra su cierre', () => {
    const cerrado = cargo({ cicloEstado: 'cerrado', cicloFechaDeCierre: '2026-11-30' });

    expect(impedimentosParaAnular([cerrado])).toEqual(['el cierre del ciclo MAIZ-1 (cierre del 2026-11-30)']);
  });

  it('una bolsa repartida nombra el reparto una sola vez por localidad y mes', () => {
    const repartida = cargo({ cicloId: null, cicloCodigo: null, cicloEstado: null, repartoMes: '2026-10-01' });

    expect(impedimentosParaAnular([repartida, repartida])).toEqual([
      'el reparto de la bolsa de Finca Norte del mes 10/2026',
    ]);
  });
});

describe('mensajeDeReaperturaVetada', () => {
  const bolsa = cargo({ cargoId: 'c2', cicloId: null, cicloCodigo: null, cicloEstado: null, montoCentavos: 500 });

  it('cuenta los destinos y lista activo, localidad, ciclo o bolsa y monto', () => {
    const mensaje = mensajeDeReaperturaVetada({
      mes: '2026-10-01',
      cargos: [cargo(), bolsa],
      verMontos: true,
      impedimentos: [],
    });

    expect(mensaje).toContain('depreciación de 10/2026 a 2 ciclos o bolsas');
    expect(mensaje).toContain('AF-1, Finca Norte, ciclo MAIZ-1, Q 125.50');
    expect(mensaje).toContain('AF-1, Finca Norte, bolsa común, Q 5.00');
    expect(mensaje).toContain('Anule esos cargos en Cultivos → Cargos por depreciación y vuelva a reabrir.');
  });

  it('sin costos.ver no lleva montos', () => {
    const mensaje = mensajeDeReaperturaVetada({
      mes: '2026-10-01',
      cargos: [cargo()],
      verMontos: false,
      impedimentos: [],
    });

    expect(mensaje).not.toContain('Q ');
  });

  it('dice qué anular antes y por qué no se anularon solos', () => {
    const mensaje = mensajeDeReaperturaVetada({
      mes: '2026-10-01',
      cargos: [cargo()],
      verMontos: true,
      impedimentos: ['el cierre del ciclo MAIZ-1'],
      faltaPermisoParaAnular: true,
    });

    expect(mensaje).toContain('Antes hay que anular el cierre del ciclo MAIZ-1.');
    expect(mensaje).toContain('no tiene permiso para anular esos cargos');
  });
});

describe('motivoDeAnulacionPorReapertura', () => {
  it('lleva el mes y el motivo de la reapertura, sin pasar de 300 caracteres', () => {
    expect(motivoDeAnulacionPorReapertura('2026-10-01', 'Falta un costo')).toBe(
      'Depreciación de 10/2026 reabierta en Activos fijos: Falta un costo',
    );
    expect(motivoDeAnulacionPorReapertura('2026-10-01', 'x'.repeat(500))).toHaveLength(300);
  });
});
