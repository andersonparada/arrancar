import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { Pago } from '../../servicios/pagos.tipos';
import { paraAnotarHoy, seAnotaHoy } from './anotar-hoy';
import { correccionDe, datosDeCorreccion, problemasDeCorreccion } from './correccion-de-pago';
import { datosDePagoSinBanco, edicionDePagoVacia } from './edicion-de-pago';
import { resumenDelPago } from './resumen-del-pago';

beforeEach(() => setActivePinia(createPinia()));

const pago = {
  fecha: '2027-01-11',
  fechaDeEntrega: null,
  pagador: 'Caja',
  recibos: [
    { reciboId: 'r1', nombreDelTrabajador: 'Ana', constancia: 'firma', vigente: true },
    { reciboId: 'r2', nombreDelTrabajador: 'Luis', constancia: null, vigente: false },
  ],
} as unknown as Pago;

const rechazo = (codigo: string, detalles?: unknown) => new ErrorApi(422, { codigo, mensaje: 'x', detalles });

describe('corregir el pago', () => {
  it('parte de lo que dice el pago, solo con las personas que siguen en él', () => {
    const edicion = correccionDe(pago);

    expect(edicion).toMatchObject({ fechaDeEntrega: '2027-01-11', pagador: 'Caja' });
    expect(edicion.personas).toEqual([{ reciboId: 'r1', nombre: 'Ana', constancia: 'firma' }]);
    expect(datosDeCorreccion({ ...edicion, motivo: '  Se anotó el lunes ' }, 'clave')).toEqual({
      motivo: 'Se anotó el lunes',
      fechaDeEntrega: '2027-01-11',
      pagador: 'Caja',
      constancias: [{ reciboId: 'r1', constancia: 'firma' }],
      claveDeIdempotencia: 'clave',
    });
  });

  it('pide un día que no sea futuro, quién pagó y el motivo', () => {
    const vacia = { ...correccionDe(pago), fechaDeEntrega: '2027-01-13', pagador: '', motivo: 'corto' };

    expect(Object.keys(problemasDeCorreccion(vacia, '2027-01-12'))).toEqual(['fechaDeEntrega', 'pagador', 'motivo']);
  });
});

describe('anotarlo hoy guardando el día en que se entregó', () => {
  it('se ofrece si el rechazo fue por la fecha, no si faltaba dinero ese día', () => {
    expect(seAnotaHoy(rechazo('dinero_ya_contado'))).toBe(true);
    expect(seAnotaHoy(rechazo('periodo_contable_cerrado'))).toBe(true);
    expect(seAnotaHoy(rechazo('efectivo_guardado_insuficiente', { seAnotaHoy: true }))).toBe(true);
    expect(seAnotaHoy(rechazo('efectivo_guardado_insuficiente'))).toBe(false);
  });

  it('manda la fecha vacía y el día escrito aparte, y la confirmación lo dice', () => {
    const escrita = { ...edicionDePagoVacia('guardado', ['r1']), pagador: 'Caja', fecha: '2027-01-09' };

    const hoy = paraAnotarHoy(escrita);
    const datos = datosDePagoSinBanco(hoy, 'clave');

    expect(datos.fecha).toBeUndefined();
    expect(datos.fechaDeEntrega).toBe('2027-01-09');
    expect(resumenDelPago(hoy, { total: null, medio: '', ultimoDia: '2027-01-09' })).toContain(
      'queda escrito que se entregó el 09/01/2027',
    );
  });
});
