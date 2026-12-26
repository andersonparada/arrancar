import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { conAyudaDeLoGuardado, errorDeLoGuardado, puedePagarConLoGuardado } from './dinero-guardado';
import {
  datosDelPago,
  erroresDelPago,
  formaInicialDePago,
  formasDePagoDisponibles,
  pagoVacio,
  registraSinMedioPorOmision,
} from '../descuentos/edicion-de-anticipo';
import { consecuenciasDeAnularElPago } from './consecuencias-de-anular';
import { datosDePagoSinBanco, edicionDePagoVacia, formasDisponibles, problemasDelPago } from './edicion-de-pago';
import { resumenDelPago } from './resumen-del-pago';

beforeEach(() => setActivePinia(createPinia()));

const sesion = (activo: boolean, permiso: boolean) => ({
  moduloActivo: (clave: string) => activo && clave === 'cuentas-por-cobrar',
  puede: (clave: string) => permiso && clave === 'cuentas-por-cobrar.salidas-de-valores.crear',
});

const rechazo = (codigo: string) => new ErrorApi(409, { codigo, mensaje: 'Del servidor.' });

describe('puedePagarConLoGuardado', () => {
  it('pide el módulo encendido y el permiso de registrar salidas', () => {
    expect(puedePagarConLoGuardado(sesion(true, true))).toBe(true);
    expect(puedePagarConLoGuardado(sesion(false, true))).toBe(false);
    expect(puedePagarConLoGuardado(sesion(true, false))).toBe(false);
  });
});

describe('errorDeLoGuardado', () => {
  it('dice cómo corregir sin decir cuánto hay', () => {
    const error = errorDeLoGuardado(rechazo('efectivo_guardado_insuficiente')) as ErrorApi;

    expect(error.message).toContain('anótelo y vuelva a intentar');
    expect(error.message).not.toContain('Q');
    expect(error.codigo).toBe('efectivo_guardado_insuficiente');
  });

  it('al pagar la planilla no pide un motivo que esa pantalla no tiene', async () => {
    for (const codigo of ['dinero_ya_contado', 'mes_de_salida_cerrado']) {
      const pago = errorDeLoGuardado(rechazo(codigo), 'pago') as ErrorApi;

      expect(pago.message).toContain('para registrarlo con fecha de hoy');
      expect(pago.message).not.toContain('motivo');
      expect((errorDeLoGuardado(rechazo(codigo)) as ErrorApi).message).toContain('escriba en el motivo');
    }
  });

  it('deja como vinieron los demás', () => {
    const otro = rechazo('recibo_ya_pagado');

    expect(errorDeLoGuardado(otro)).toBe(otro);
  });

  it('cambia el mensaje de la llamada rechazada', async () => {
    const llamada = () => Promise.reject(rechazo('dinero_ya_contado'));

    await expect(conAyudaDeLoGuardado(llamada)).rejects.toThrow('Fecha de entrega');
  });
});

describe('pagar la planilla de lo guardado', () => {
  const edicion = {
    ...edicionDePagoVacia('guardado', ['r1']),
    pagador: 'Ana López',
    constancias: { r1: 'firma' as const },
  };

  it('se ofrece al final, con Bancos o sin él, solo a quien puede usarlo', () => {
    expect(formasDisponibles(true, true)).toEqual(['transferencia', 'cheques', 'retiro', 'guardado']);
    expect(formasDisponibles(false, true)).toEqual(['sin_banco', 'guardado']);
    expect(formasDisponibles(false)).toEqual(['sin_banco']);
  });

  it('pide quién paga y la constancia, y manda que sale de lo guardado', () => {
    expect(Object.keys(problemasDelPago({ ...edicion, pagador: '', constancias: {} }))).toEqual([
      'pagador',
      'constancias',
    ]);
    expect(datosDePagoSinBanco(edicion, 'c').delDineroGuardado).toBe(true);
    expect(datosDePagoSinBanco({ ...edicion, forma: 'sin_banco' }, 'c')).not.toHaveProperty('delDineroGuardado');
  });

  it('el resumen y la anulación dicen de dónde sale y a dónde vuelve', () => {
    expect(resumenDelPago(edicion, { total: 10000, medio: '', ultimoDia: '' })).toContain(
      'sale del dinero guardado de las ventas y lo entrega Ana López',
    );
    expect(consecuenciasDeAnularElPago('efectivo_sin_banco', true).join(' ')).toContain('vuelve al dinero guardado');
  });
});

describe('dar un anticipo de lo guardado', () => {
  const pago = { ...pagoVacio('dinero_guardado'), pagador: 'Ana', constancia: 'firma' as const };

  it('viaja como efectivo sin banco que sale de lo guardado', () => {
    expect(datosDelPago(pago, 'c')).toMatchObject({
      forma: 'efectivo_sin_banco',
      delDineroGuardado: true,
      pagador: 'Ana',
      constancia: 'firma',
    });
  });

  it('pide quién entrega y la constancia', () => {
    expect(Object.keys(erroresDelPago(pagoVacio('dinero_guardado')))).toEqual(['pagador', 'constancia']);
  });

  it('se ofrece al final y abre en él solo si no hay cuentas ni chequeras', () => {
    const medios = { bancosActivo: true, cuentas: 0, chequeras: 0, conDineroGuardado: true };

    expect(formasDePagoDisponibles(true, true)).toEqual(['transferencia', 'cheque', 'dinero_guardado']);
    expect(formaInicialDePago(medios)).toBe('dinero_guardado');
    expect(registraSinMedioPorOmision(medios)).toBe(false);
    expect(formaInicialDePago({ ...medios, cuentas: 1 })).toBe('transferencia');
    expect(formaInicialDePago({ ...medios, bancosActivo: false })).toBe('efectivo_sin_banco');
  });
});

describe('«Corregir el pago» sin efectivo en esa fecha', () => {
  it('dice qué hacer, sin cifra y sin ofrecer pagar menos', () => {
    const rechazo = new ErrorApi(422, { codigo: 'efectivo_guardado_insuficiente', mensaje: 'No hay tanto.' });
    const { message } = errorDeLoGuardado(rechazo, 'correccion') as ErrorApi;

    expect(message).toContain('escriba la fecha en que de verdad lo sacó, o anule el pago');
    expect(message).not.toContain('pague menos');
    expect(message).not.toMatch(/\d/);
  });
});
