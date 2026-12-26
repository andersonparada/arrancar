import { describe, expect, it } from 'vitest';
import {
  avisoDeAntesDelInicio,
  avisoDeLibrosSinMover,
  avisoDelMesDelIsr,
  diaDeEntrega,
  exigirAlgunCambio,
  exigirPagoCorregible,
  fechaAparte,
  seMuevenLosLibros,
} from './correccion-de-pago.js';
import { avisoDeCambioDeMesDelIsr, type CambioDeMes } from './cambio-de-mes-del-isr.js';
import type { PagoDePlanilla } from './datos-de-pago.js';

const pago = { forma: 'efectivo_sin_banco', estado: 'vigente', fecha: '2027-01-11', fechaDeEntrega: null } as never;
const listas = { hayConteoDesde: false, salidaEnLaFecha: true, mesesAbiertos: true, desdeElInicio: true };

describe('corregir un pago', () => {
  it('mueve los libros solo sin conteo, con la salida en su fecha y los dos meses abiertos', () => {
    expect(seMuevenLosLibros(listas)).toBe(true);
    expect(seMuevenLosLibros({ ...listas, hayConteoDesde: true })).toBe(false);
    expect(seMuevenLosLibros({ ...listas, salidaEnLaFecha: false })).toBe(false);
    expect(seMuevenLosLibros({ ...listas, mesesAbiertos: false })).toBe(false);
    expect(seMuevenLosLibros({ ...listas, desdeElInicio: false })).toBe(false);
  });

  it('avisa del día anterior al inicio de la contabilidad y dónde quedó el pago', () => {
    const datos = { dia: '2026-12-30', inicio: '2027-01-01', fecha: '2027-01-05' };
    expect(avisoDeAntesDelInicio(datos)[0]!.detalle).toBe(
      'El 30/12/2026 es anterior al inicio de la contabilidad (01/01/2027). Se guardó el día de entrega, pero en ' +
        'los libros el pago sigue el 05/01/2027. Avise a su contador para que revise los saldos de apertura.',
    );
    expect(avisoDeAntesDelInicio({ ...datos, inicio: null })).toEqual([]);
    expect(avisoDeAntesDelInicio({ ...datos, dia: '2027-01-01' })).toEqual([]);
  });

  it('al corregir dice de qué mes a cuál pasa el ISR y qué hacer con lo ya pagado', () => {
    const cambio: CambioDeMes = { antes: '2026-11-30', despues: '2026-12-15', origen: 'sin_pago', destino: 'sin_pago' };
    const texto = (datos: CambioDeMes) => avisoDeCambioDeMesDelIsr(datos)[0]!.detalle;

    expect(texto(cambio)).toBe(
      'El dinero se entregó el 15/12/2026: el ISR retenido pasa de noviembre de 2026 a diciembre de 2026. Si alguno ' +
        'de los dos meses ya se declaró, avise a su contador. El IGSS no cambia.',
    );
    expect(texto({ ...cambio, origen: 'sobra' })).toContain(
      'El ISR de noviembre de 2026 ya se pagó a la SAT. No anule ese pago ni pague otra vez en diciembre de 2026',
    );
    expect(texto({ ...cambio, destino: 'falta' })).toContain(
      'El ISR de diciembre de 2026 ya se pagó a la SAT sin esta parte: falta la diferencia, no el total.',
    );
    expect(texto({ ...cambio, destino: 'cuadrado' })).toContain('queda cuadrado con lo pagado');
    expect(texto({ ...cambio, destino: 'cuadrado' })).not.toContain('falta la diferencia');
    expect(avisoDeCambioDeMesDelIsr({ ...cambio, despues: '2026-11-02' })).toEqual([]);
  });

  it('cuando solo se escribe el día dice por qué no se movieron los libros', () => {
    const libre = { hayConteoDesde: false, salidaEnLaFecha: true, mesesAbiertos: true, desdeElInicio: true };
    const fechas = { pago: '2026-11-30', dia: '2026-12-26', cerrados: [] };
    const texto = (condiciones: typeof libre, cerrados: string[] = []) =>
      avisoDeLibrosSinMover(condiciones, { ...fechas, cerrados })[0]?.detalle;

    expect(texto({ ...libre, mesesAbiertos: false }, ['2026-11-30'])).toBe(
      'Se guardó el día de entrega, pero en los libros el pago sigue el 30/11/2026 porque en Contabilidad ya está ' +
        'cerrado noviembre de 2026. Avise a su contador.',
    );
    expect(texto({ ...libre, hayConteoDesde: true })).toContain('ya se contó desde el 30/11/2026');
    expect(texto(libre)).toBeUndefined();
    expect(texto({ ...libre, desdeElInicio: false, hayConteoDesde: true })).toBeUndefined();
  });

  it('solo se corrige un pago vigente en efectivo y con algún cambio', () => {
    const transferencia = { forma: 'transferencia', estado: 'vigente' } as PagoDePlanilla;
    expect(() => exigirPagoCorregible(transferencia)).toThrow('Solo se corrige');
    const igual = { fechaDeEntrega: '2027-01-11', pagador: 'Caja', constancias: [] };
    const conPagador = { ...(pago as object), pagador: 'Caja' } as PagoDePlanilla;
    expect(() => exigirAlgunCambio(conPagador, igual)).toThrow('No cambió nada');
    expect(() => exigirAlgunCambio(conPagador, { ...igual, pagador: 'Luis' })).not.toThrow();
  });

  it('el día real se guarda aparte solo si difiere del de los libros', () => {
    expect(diaDeEntrega({ fecha: '2027-01-11', fechaDeEntrega: null })).toBe('2027-01-11');
    expect(diaDeEntrega({ fecha: '2027-01-11', fechaDeEntrega: '2027-01-09' })).toBe('2027-01-09');
    expect(fechaAparte('2027-01-11', '2027-01-11')).toBeNull();
    expect(fechaAparte('2027-01-09', '2027-01-11')).toBe('2027-01-09');
  });

  it('avisa del ISR solo cuando cambia de mes, sin mover el IGSS', () => {
    expect(avisoDelMesDelIsr('2027-01-11', '2027-01-09')).toEqual([]);
    const [aviso] = avisoDelMesDelIsr('2027-02-01', '2027-01-30');
    expect(aviso!.detalle).toContain('El dinero se entregó el 30/01/2027: el ISR retenido cuenta en enero.');
    expect(aviso!.detalle).toContain('El IGSS no cambia.');
  });
});
