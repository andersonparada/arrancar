import { describe, expect, it } from 'vitest';
import { datosParaCargar, edicionDe, edicionNueva, erroresDeSaldo } from './edicion-de-saldo';
import { corteDeLaCarga } from './estado-de-la-carga';
import {
  avisosDePendienteEnCero,
  confirmacionesDe,
  erroresDeConfirmacion,
  pendienteEnCero,
} from './pendientes-en-cero';
import { saldoDeEjemplo } from './soporte-de-saldos.soporte';

describe('pendientes del período anterior en Q0', () => {
  it('vacío o cero cuenta como Q0', () => {
    const edicion = edicionNueva('t1');
    expect(pendienteEnCero(edicion, 'aguinaldo')).toBe(true);
    edicion.montos.aguinaldoPendientePeriodoAnterior = '0.00';
    expect(pendienteEnCero(edicion, 'aguinaldo')).toBe(true);
    edicion.montos.aguinaldoPendientePeriodoAnterior = '150';
    expect(pendienteEnCero(edicion, 'aguinaldo')).toBe(false);
  });

  it('sin confirmar no se guarda: el error sale en la confirmación de cada prestación', () => {
    const edicion = edicionNueva('t1');
    edicion.montos.bono14PendientePeriodoAnterior = '80.00';
    expect(Object.keys(erroresDeConfirmacion(edicion))).toEqual(['aguinaldoPendienteEnCeroConfirmado']);
    expect(erroresDeSaldo(edicion).aguinaldoPendienteEnCeroConfirmado).toBeTruthy();
    edicion.confirmaciones.aguinaldo = true;
    expect(erroresDeSaldo(edicion)).toEqual({});
  });

  it('solo se envía como confirmada la prestación cuyo pendiente está en Q0', () => {
    const edicion = edicionNueva('t1');
    edicion.montos.bono14PendientePeriodoAnterior = '80.00';
    edicion.confirmaciones = { aguinaldo: true, bono14: true };
    expect(confirmacionesDe(edicion)).toEqual({
      aguinaldoPendienteEnCeroConfirmado: true,
      bono14PendienteEnCeroConfirmado: false,
    });
    expect(datosParaCargar(edicion)).toMatchObject({ trabajadorId: 't1', aguinaldoPendienteEnCeroConfirmado: true });
  });

  it('al corregir, la confirmación vuelve a pedirse si el pendiente sigue en Q0', () => {
    expect(Object.keys(erroresDeSaldo(edicionDe(saldoDeEjemplo())))).toEqual([
      'aguinaldoPendienteEnCeroConfirmado',
      'bono14PendienteEnCeroConfirmado',
    ]);
  });
});

describe('avisos de un pendiente en Q0 en plena época de pago', () => {
  it('el aguinaldo avisa con el corte entre el 1 de diciembre y el 31 de enero, y el Bono 14 en julio', () => {
    expect(avisosDePendienteEnCero(edicionNueva('t1', '2026-12-31'))).toHaveLength(1);
    expect(avisosDePendienteEnCero(edicionNueva('t1', '2026-01-15'))).toHaveLength(1);
    expect(avisosDePendienteEnCero(edicionNueva('t1', '2026-07-15'))).toHaveLength(1);
    expect(avisosDePendienteEnCero(edicionNueva('t1', '2026-04-30'))).toEqual([]);
  });

  it('con un pendiente mayor que cero o sin corte conocido no avisa', () => {
    const edicion = edicionNueva('t1', '2026-12-31');
    edicion.montos.aguinaldoPendientePeriodoAnterior = '10.00';
    edicion.montos.bono14PendientePeriodoAnterior = '10.00';
    expect(avisosDePendienteEnCero(edicion)).toEqual([]);
    expect(avisosDePendienteEnCero(edicionNueva('t1'))).toEqual([]);
  });

  it('el corte es el día anterior a la fecha de inicio de la empresa', () => {
    expect(corteDeLaCarga({ fechaDeInicio: '2026-01-01' } as never)).toBe('2025-12-31');
    expect(corteDeLaCarga({ fechaDeInicio: null } as never)).toBeNull();
    expect(corteDeLaCarga(null)).toBeNull();
  });
});
