import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import {
  datosDeConstancia,
  diferenciaDeLaConstancia,
  edicionDeConstanciaAbierta,
  erroresDeConstancia,
  esPeriodoDeclarado,
  sumaDeLasRetenciones,
} from './edicion-de-constancia';
import { retencionRecibida } from './retenciones.soporte';

beforeEach(() => setActivePinia(createPinia()));

const retenciones = [retencionRecibida({ id: 'a', monto: '100.00' }), retencionRecibida({ id: 'b', monto: '50.50' })];
const llena = () => ({
  ...edicionDeConstanciaAbierta(retenciones),
  numero: ' 555 ',
  fecha: '2026-11-20',
});

describe('abrir la constancia', () => {
  it('toma el cliente y el impuesto de lo marcado y suma el total', () => {
    const edicion = edicionDeConstanciaAbierta(retenciones);
    expect(edicion).toMatchObject({ abierta: true, clienteId: 'c1', impuesto: 'iva', total: '150.50' });
    expect(sumaDeLasRetenciones(edicion)).toBe('150.50');
    expect(diferenciaDeLaConstancia(edicion)).toBeNull();
  });

  it('dice la diferencia con signo si el papel trae otro total', () => {
    expect(diferenciaDeLaConstancia({ ...llena(), total: '151.00' })).toBe('0.50');
    expect(diferenciaDeLaConstancia({ ...llena(), total: '150.00' })).toBe('-0.50');
    expect(diferenciaDeLaConstancia({ ...llena(), total: 'abc' })).toBeNull();
  });
});

describe('errores antes de enviar', () => {
  it('una constancia completa no tiene errores', () => {
    expect(erroresDeConstancia(llena(), '2026-11-25')).toEqual({});
  });

  it('pide número, fecha y total, y dice cómo corregirlos', () => {
    const errores = erroresDeConstancia({ ...llena(), numero: ' ', fecha: '', total: '0' }, '2026-11-25');
    expect(errores.numero).toContain('número');
    expect(errores.fecha).toContain('fecha');
    expect(errores.total).toContain('150.00');
  });

  it('no deja una fecha futura ni un número demasiado largo', () => {
    const errores = erroresDeConstancia({ ...llena(), fecha: '2026-12-01', numero: 'x'.repeat(41) }, '2026-11-25');
    expect(errores.fecha).toContain('posterior a hoy');
    expect(errores.numero).toContain('40');
  });

  it('con período a mano pide el mes y el motivo', () => {
    const errores = erroresDeConstancia({ ...llena(), eligePeriodo: true }, '2026-11-25');
    expect(errores.periodoDeAplicacion).toBeDefined();
    expect(errores.motivoDelPeriodo).toBeDefined();
    const completo = { ...llena(), eligePeriodo: true, periodo: '2026-12', motivoDelPeriodo: 'Mes abierto' };
    expect(erroresDeConstancia(completo, '2026-11-25')).toEqual({});
  });

  it('rechaza un archivo que no es PDF ni foto, o vacío', () => {
    const raro = { type: 'text/plain', size: 10, name: 'a.txt' } as File;
    const vacio = { type: 'application/pdf', size: 0, name: 'a.pdf' } as File;
    expect(erroresDeConstancia({ ...llena(), archivo: raro }, '2026-11-25').archivo).toContain('PDF');
    expect(erroresDeConstancia({ ...llena(), archivo: vacio }, '2026-11-25').archivo).toContain('vacío');
  });
});

describe('lo que se manda al servidor', () => {
  it('limpia el número y no manda período si no se escogió', () => {
    expect(datosDeConstancia(llena())).toEqual({
      clienteId: 'c1',
      impuesto: 'iva',
      numero: '555',
      fecha: '2026-11-20',
      total: '150.50',
      retencionIds: ['a', 'b'],
      periodoDeAplicacion: null,
      motivoDelPeriodo: null,
    });
  });

  it('manda el período a mano como primer día del mes con su motivo', () => {
    const datos = datosDeConstancia({
      ...llena(),
      eligePeriodo: true,
      periodo: '2026-12',
      motivoDelPeriodo: ' Mes abierto ',
    });
    expect(datos.periodoDeAplicacion).toBe('2026-12-01');
    expect(datos.motivoDelPeriodo).toBe('Mes abierto');
  });

  it('acepta la coma decimal en el total', () => {
    expect(datosDeConstancia({ ...llena(), total: '150,50' }).total).toBe('150.50');
  });
});

describe('período declarado', () => {
  it('reconoce el error del servidor que pide otro período', () => {
    const declarado = new ErrorApi(409, { codigo: 'periodo_de_aplicacion_declarado', mensaje: 'Declarado' });
    const otro = new ErrorApi(409, { codigo: 'constancia_repetida', mensaje: 'Repetida' });
    expect(esPeriodoDeclarado(declarado)).toBe(true);
    expect(esPeriodoDeclarado(otro)).toBe(false);
    expect(esPeriodoDeclarado(new Error('x'))).toBe(false);
  });
});
