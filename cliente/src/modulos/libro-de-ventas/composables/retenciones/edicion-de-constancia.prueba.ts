import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import {
  datosDeConstancia,
  diferenciaDeLaConstancia,
  edicionDeConstanciaAbierta,
  erroresDeConstancia,
  mesDeclaradoDe,
  sumaDeLasRetenciones,
} from './edicion-de-constancia';
import { retencionRecibida } from './retenciones.soporte';

beforeEach(() => setActivePinia(createPinia()));

const retenciones = [retencionRecibida({ id: 'a', monto: '100.00' }), retencionRecibida({ id: 'b', monto: '50.50' })];
const reglas = { privados: 'factura', sectorPublico: 'constancia' } as const;
const llena = () => ({
  ...edicionDeConstanciaAbierta(retenciones, reglas),
  numero: ' 555 ',
  fecha: '2026-11-20',
});

describe('abrir la constancia', () => {
  it('toma el cliente y el impuesto de lo marcado y suma el total', () => {
    const edicion = edicionDeConstanciaAbierta(retenciones, reglas);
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

  it('con otro mes a mano pide el mes y el motivo', () => {
    const otro = { ...llena(), eleccion: 'otro' as const };
    expect(erroresDeConstancia(otro, '2026-11-25').periodoDeAplicacion).toBeDefined();
    const completo = { ...otro, periodo: '2026-12', motivoDelPeriodo: 'Mes abierto' };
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
      mesElegido: null,
      periodoDeAplicacion: null,
      motivoDelPeriodo: null,
    });
  });

  it('manda el otro mes como su primer día, con su motivo', () => {
    const datos = datosDeConstancia({
      ...llena(),
      eleccion: 'otro',
      periodo: '2026-12',
      motivoDelPeriodo: ' Mes abierto ',
    });
    expect(datos).toMatchObject({
      mesElegido: 'otro',
      periodoDeAplicacion: '2026-12-01',
      motivoDelPeriodo: 'Mes abierto',
    });
  });

  it('manda el total sin las comas de miles', () => {
    expect(datosDeConstancia({ ...llena(), total: '1,150.50' }).total).toBe('1150.50');
    expect(datosDeConstancia({ ...llena(), total: '150.50' }).total).toBe('150.50');
  });
});

describe('mes declarado', () => {
  it('toma los detalles del error del servidor que pregunta en qué mes restar', () => {
    const detalles = { razon: 'elegir', retenciones: [], declarados: [] };
    const declarado = new ErrorApi(409, { codigo: 'periodo_de_aplicacion_declarado', mensaje: 'Declarado', detalles });
    const otro = new ErrorApi(409, { codigo: 'constancia_repetida', mensaje: 'Repetida' });
    expect(mesDeclaradoDe(declarado)).toEqual(detalles);
    expect(mesDeclaradoDe(otro)).toBeNull();
    expect(mesDeclaradoDe(new Error('x'))).toBeNull();
  });
});
