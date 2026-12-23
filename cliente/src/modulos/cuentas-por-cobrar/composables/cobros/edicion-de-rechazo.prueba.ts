import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  edicionDeRechazoVacia,
  erroresDeRechazo,
  esChequeVigente,
  impedimentoDelRechazo,
  MENSAJE_DEL_CHEQUE_EN_LA_CAJA,
  pideDondeSeDebito,
  resumenDelRechazo,
  solicitudDeRechazo,
  type SituacionDelRechazo,
} from './edicion-de-rechazo';

// Los formatos de fecha y monto leen la sesión (Pinia).
beforeEach(() => setActivePinia(createPinia()));

const HOY = '2026-12-22';

const situacion = (cambios: Partial<SituacionDelRechazo['cobro']> = {}, bancosActivo = true): SituacionDelRechazo => ({
  cobro: { forma: 'caja', medio: 'cheque', estado: 'vigente', movimientoId: null, fecha: '2026-12-10', ...cambios },
  bancosActivo,
});

const edicion = (cambios = {}) => ({ ...edicionDeRechazoVacia(HOY), motivo: ' Sin fondos ', ...cambios });

describe('rechazo de un cheque', () => {
  it('solo se ofrece en un cobro vigente con cheque', () => {
    expect(esChequeVigente(situacion().cobro)).toBe(true);
    expect(esChequeVigente(situacion({ medio: 'efectivo' }).cobro)).toBe(false);
    expect(esChequeVigente(situacion({ estado: 'rechazado' }).cobro)).toBe(false);
  });

  it('pregunta por el débito solo si no entró por Bancos y Bancos está activo', () => {
    expect(pideDondeSeDebito(situacion())).toBe(true);
    expect(pideDondeSeDebito(situacion({ movimientoId: 'm1' }))).toBe(false);
    expect(pideDondeSeDebito(situacion({}, false))).toBe(false);
  });

  it('con Bancos apagado no deja rechazar un cheque depositado', () => {
    expect(impedimentoDelRechazo(situacion({ movimientoId: 'm1' }, false))).toContain('ahora no está disponible');
    expect(impedimentoDelRechazo(situacion({}, false))).toBeNull();
    expect(impedimentoDelRechazo(situacion({ movimientoId: 'm1' }))).toBeNull();
  });

  it('pide motivo, fecha válida y la respuesta del débito', () => {
    const errores = erroresDeRechazo(edicion({ motivo: ' ', fecha: '2026-12-01' }), situacion(), HOY);
    expect(Object.keys(errores).sort()).toEqual(['debito', 'fecha', 'motivo']);
    expect(erroresDeRechazo(edicion({ fecha: '2026-12-23', debito: 'no' }), situacion(), HOY).fecha).toContain(
      'futura',
    );
    expect(erroresDeRechazo(edicion({ debito: 'si' }), situacion(), HOY)).toHaveProperty('cuentaBancariaId');
    expect(erroresDeRechazo(edicion(), situacion({ movimientoId: 'm1' }), HOY)).toEqual({});
  });

  it('manda la cuenta, «sin débito» o ninguna de las dos', () => {
    const base = { motivo: 'Sin fondos', fecha: HOY };
    expect(solicitudDeRechazo(edicion({ debito: 'si', cuentaBancariaId: 'a' }), situacion())).toEqual({
      ...base,
      cuentaBancariaId: 'a',
    });
    expect(solicitudDeRechazo(edicion({ debito: 'no' }), situacion())).toEqual({ ...base, sinDebitoEnElBanco: true });
    expect(solicitudDeRechazo(edicion(), situacion({ movimientoId: 'm1' }))).toEqual(base);
  });

  it('el resumen dice lo que vuelve a deberse, las retenciones, los dos recibos y lo que pasa en el banco', () => {
    const cobro = { monto: '90.00', aplicado: '80.00', retenido: '12.00', saldoAFavor: '10.00' };
    const enDos = { ...situacion({ movimientoId: 'm1' }), recibosDelCheque: 2 };
    const frases = resumenDelRechazo(cobro, edicion(), enDos).join(' ');
    expect(frases).toContain('2 recibos');
    expect(frases).toContain('vuelven a deber');
    expect(frases).toContain('se mantienen');
    expect(frases).toContain('a favor');
    expect(frases).toContain('misma cuenta');
    const sinDebito = resumenDelRechazo(cobro, edicion({ debito: 'no' }), situacion());
    expect(sinDebito.at(-1)).toBe('No se anota nada en el banco.');
    const sinCuentas = resumenDelRechazo(cobro, edicion(), situacion({}, false));
    expect(sinCuentas.join(' ')).not.toContain('banco un débito');
    expect(sinCuentas.at(-1)).not.toContain('No se anota');
  });
});

describe('cuántos recibos se rechazan', () => {
  it('lo dice el cheque y no el grupo del pago: con uno solo no habla de recibos', () => {
    const cobro = { monto: '90.00', aplicado: '90.00', retenido: '0.00', saldoAFavor: '0.00' };
    const uno = { ...situacion(), recibosDelCheque: 1 };
    expect(resumenDelRechazo(cobro, edicion(), uno).join(' ')).not.toContain('recibos');
  });
});

describe('el cheque que puede seguir en la caja', () => {
  const conPregunta = { ...situacion(), preguntaPorLaCaja: true };
  const errorDe = (yaSalioDeLaCaja: 'si' | 'no' | '') =>
    erroresDeRechazo(edicion({ debito: 'no', yaSalioDeLaCaja }), conPregunta, HOY).yaSalioDeLaCaja;

  it('no trae respuesta marcada, la pide y con «No» dice qué hacer antes', () => {
    expect(edicionDeRechazoVacia(HOY).yaSalioDeLaCaja).toBe('');
    expect(errorDe('')).toContain('ya salió');
    expect(errorDe('no')).toBe(MENSAJE_DEL_CHEQUE_EN_LA_CAJA);
    expect(errorDe('si')).toBeUndefined();
  });

  it('envía la respuesta solo cuando se preguntó', () => {
    const escrita = edicion({ debito: 'no', yaSalioDeLaCaja: 'si' });

    expect(solicitudDeRechazo(escrita, conPregunta).yaSalioDeLaCaja).toBe(true);
    expect(solicitudDeRechazo(escrita, situacion())).not.toHaveProperty('yaSalioDeLaCaja');
  });
});
