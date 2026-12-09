import { describe, expect, it } from 'vitest';
import type { FormatoDeChequeDetalle } from '../../servicios/tipos-de-formatos-de-cheque';
import { insigniaDelFormato } from './detalles-de-formato-de-cheque';
import {
  conOtraBase,
  datosDeFormato,
  edicionDeFormato,
  edicionNueva,
  hayCambiosSinGuardar,
} from './edicion-de-formato-de-cheque';
import { formatoDeEjemplo, plantillasDeEjemplo } from './ejemplos-de-formato';

const plantillas = plantillasDeEjemplo();

const detalle = (cambios: Partial<FormatoDeChequeDetalle> = {}): FormatoDeChequeDetalle => ({
  id: 'f1',
  nombre: 'Banco',
  base: 'cheque_suelto',
  versionDeBase: 1,
  ajustes: { beneficiario: { xMm: 30 } },
  probado: false,
  probadoEn: null,
  activo: true,
  chequerasQueLoUsan: 0,
  versionNueva: null,
  resuelto: { ...formatoDeEjemplo(), beneficiario: { ...formatoDeEjemplo().beneficiario, xMm: 30 } },
  danado: false,
  ...cambios,
});

describe('un formato en una versión vieja de la plantilla', () => {
  const conVersionNueva = detalle({ versionNueva: { version: 2, motivo: 'Se corrigió el ancho' } });

  it('se abre bloqueado: se ve pero no se mueve', () => {
    const edicion = edicionDeFormato(conVersionNueva, plantillas);
    expect(edicion.bloqueada).toBe(true);
    expect(edicion.versionNueva?.version).toBe(2);
  });

  it('al guardar manda los ajustes que ya tenía, no los calculados contra la versión nueva', () => {
    const edicion = { ...edicionDeFormato(conVersionNueva, plantillas), nombre: 'Banco nuevo' };
    expect(datosDeFormato(edicion, plantillas)).toEqual({
      nombre: 'Banco nuevo',
      base: 'cheque_suelto',
      ajustes: { beneficiario: { xMm: 30 } },
    });
  });

  it('cambiar de plantilla lo desbloquea (es otro formato en la práctica)', () => {
    const edicion = edicionDeFormato(conVersionNueva, plantillas);
    const otra = conOtraBase(edicion, plantillas, 'voucher_carta_arriba');
    expect(otra).toMatchObject({ bloqueada: false, versionNueva: null, ajustesGuardados: {} });
  });

  it('sin versión nueva se puede editar y los ajustes se calculan contra la plantilla', () => {
    const edicion = edicionDeFormato(detalle(), plantillas);
    expect(edicion.bloqueada).toBe(false);
    expect(datosDeFormato(edicion, plantillas).ajustes).toEqual({ beneficiario: { xMm: 30 } });
  });

  it('si la plantilla ya no se ofrece, queda bloqueado y conserva sus ajustes', () => {
    const edicion = edicionDeFormato(detalle({ base: 'cheque_suelto_casillas' }), plantillas);
    expect(edicion.bloqueada).toBe(true);
    expect(datosDeFormato(edicion, plantillas).ajustes).toEqual({ beneficiario: { xMm: 30 } });
  });

  it('un formato dañado no se bloquea: se corrige sobre la plantilla', () => {
    const edicion = edicionDeFormato(detalle({ resuelto: null, danado: true }), plantillas);
    expect(edicion.bloqueada).toBe(false);
  });
});

describe('cambios sin guardar', () => {
  it('recién abierto no hay cambios', () => {
    expect(hayCambiosSinGuardar(edicionNueva(plantillas))).toBe(false);
    expect(hayCambiosSinGuardar(edicionDeFormato(detalle(), plantillas))).toBe(false);
  });

  it('escribir el nombre o mover un campo sí cuentan', () => {
    const edicion = edicionNueva(plantillas);
    edicion.nombre = 'Mi banco';
    expect(hayCambiosSinGuardar(edicion)).toBe(true);
    const movida = edicionNueva(plantillas);
    movida.formato!.beneficiario.xMm = 40;
    expect(hayCambiosSinGuardar(movida)).toBe(true);
  });

  it('con la ventana cerrada no hay nada que perder', () => {
    const edicion = { ...edicionNueva(plantillas), nombre: 'x', abierta: false };
    expect(hayCambiosSinGuardar(edicion)).toBe(false);
  });
});

describe('la marca de la tarjeta', () => {
  const base = detalle();

  it('una versión nueva gana sobre «Sin probar»', () => {
    expect(insigniaDelFormato({ ...base, versionNueva: { version: 2, motivo: null } })).toBe('Versión nueva');
  });

  it('sin versión nueva, avisa si falta la prueba', () => {
    expect(insigniaDelFormato(base)).toBe('Sin probar');
    expect(insigniaDelFormato({ ...base, probado: true })).toBeUndefined();
  });
});
