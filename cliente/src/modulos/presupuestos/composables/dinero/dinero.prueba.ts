import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DineroPorMes, MesDeDinero, PrevistoPorPagar } from '../../servicios/dinero.api';
import {
  avisoDeMovido,
  consecuencia,
  marcaNueva,
  mesesParaMover,
  notaDePlazo,
  resumenDeMarca,
  solicitudDeMarca,
} from './marca';
import { atrasadosDe, tarjetasDeMes } from './meses-de-dinero';
import { respuestaDe } from './respuesta';

const mes = (cual: string, termina: string): MesDeDinero => ({
  ...{ mes: cual, empieza: '100.00', entra: '10.00', sale: '50.00', termina },
  lineas: [
    { origen: 'Lo previsto', concepto: 'Abono', sentido: 'sale', monto: '40.00' },
    { origen: 'Cuentas', concepto: null, sentido: 'sale', monto: '10.00' },
  ],
  impuestos: [],
});

const abono: PrevistoPorPagar = {
  ...{ renglonId: 'r1', rubro: 'Abono', mes: '2027-04-01', monto: '44.80', sinIva: '40.00' },
  ...{ mesDePago: '2027-05-01', mesesParaPagar: 1, sentido: 'sale', mide: 'compra' },
};

const dinero = (extra: Partial<DineroPorMes> = {}): DineroPorMes => ({
  hoy: '2027-05-10',
  empieza: '100.00',
  saldos: [],
  meses: [mes('2027-05-01', '60.00'), mes('2027-06-01', '20.00')],
  primerMesEnQueFalta: null,
  porResponder: [],
  previsto: [abono],
  sinConfirmar: [],
  leDebenVencido: [],
  seguimientos: [],
  siembras: null,
  avisos: [],
  incompleto: false,
  conVentas: false,
  ...extra,
});

beforeEach(() => setActivePinia(createPinia()));

describe('la respuesta de un vistazo', () => {
  it('dice hasta cuándo alcanza y cuál es el mes más bajo', () => {
    const respuesta = respuestaDe(dinero());

    expect(respuesta.tono).toBe('bien');
    expect(respuesta.titulo).toBe('Le alcanza hasta junio 2027');
    expect(respuesta.explicacion).toContain('junio 2027');
    expect(respuesta.mes).toBe('2027-06-01');
  });

  it('dice el primer mes en que falta y cuánto', () => {
    const respuesta = respuestaDe(dinero({ primerMesEnQueFalta: { mes: '2027-06-01', falta: '15.00' } }));

    expect(respuesta).toMatchObject({ tono: 'mal', titulo: 'Le falta dinero en junio 2027', mes: '2027-06-01' });
    expect(respuesta.explicacion).toContain('15.00');
  });

  it('sin ver todo el dinero no asegura que falte', () => {
    const primerMesEnQueFalta = { mes: '2027-06-01', falta: '15.00' };
    const respuesta = respuestaDe(dinero({ incompleto: true, primerMesEnQueFalta }));

    expect(respuesta).toMatchObject({ tono: 'regular', titulo: 'Con lo que usted ve, falta dinero en junio 2027' });
  });

  it('no da por buena una cuenta a medias y suma lo atrasado', () => {
    const atrasado = { ...abono, monto: '5.00', sinIva: '5.00' };
    const respuesta = respuestaDe(
      dinero({ avisos: ['sin_presupuesto_principal'], porResponder: [atrasado, atrasado], sinConfirmar: [atrasado] }),
    );

    expect(respuesta.tono).toBe('regular');
    expect(respuesta.salvedades).toHaveLength(3);
    expect(respuesta.salvedades[1]).toContain('10.00');
  });
});

describe('las tarjetas de cada mes', () => {
  it('separa lo que entra y sale, y cambia la línea prevista por lo que se puede marcar', () => {
    const [mayo, junio] = tarjetasDeMes(dinero());
    const salidas = mayo!.lados[1]!;

    expect(salidas.previsto).toMatchObject([{ rubro: 'Abono', atrasado: true, clave: 'r1|2027-04-01' }]);
    expect(salidas.lineas.map((l) => l.origen)).toEqual(['Cuentas']);
    expect(junio!.lados[1]!.previsto).toEqual([]);
    expect(mayo!.falta).toBe(false);
  });

  it('junta lo atrasado del mismo renglón y mes', () => {
    const parte = { ...abono, monto: '5.60', sinIva: '5.00' };

    expect(atrasadosDe([parte, parte])).toMatchObject([{ monto: '11.20', sinIva: '10.00' }]);
  });
});

describe('marcar lo previsto', () => {
  const pendiente = { ...abono, mesesParaPagar: 0 };

  it('propone todo lo que falta y no manda monto si no se cambia', () => {
    const edicion = marcaNueva(pendiente, '2027-05-10');

    expect(edicion.monto).toBe('40.00');
    expect(solicitudDeMarca(edicion)).toMatchObject({ monto: null, mesNuevo: null, mes: '2027-04-01' });
    expect(solicitudDeMarca({ ...edicion, monto: '15' }).monto).toBe('15');
    expect(resumenDeMarca(edicion)).toContain('de Abono');
  });

  it('al mover manda el mes nuevo y ofrece desde el actual, sin el que ya tiene', () => {
    const edicion = marcaNueva(pendiente, '2027-05-10', 'mover');

    expect(solicitudDeMarca(edicion).mesNuevo).toBe('2027-06-01');
    expect(mesesParaMover('2027-05-10', '2027-05-01')[0]!.valor).toBe('2027-06-01');
    expect(mesesParaMover('2027-05-10', '2027-04-01')[0]!.valor).toBe('2027-05-01');
  });

  const textoDe = (extra: Partial<PrevistoPorPagar>, conVentas = false) =>
    consecuencia(marcaNueva({ ...pendiente, ...extra }, '2027-05-10'), conVentas).join(' ');

  it('avisa del doble descuento en un gasto y del impuesto en un ingreso', () => {
    const ingreso = { sentido: 'entra', mide: 'ingreso' } as const;

    expect(textoDe({})).toContain('descontará otra vez');
    expect(textoDe(ingreso, true)).toContain('factura');
    expect(textoDe(ingreso)).toContain('se sigue calculando');
  });

  it('un «solo dinero» que entra se espera, no se resta ni lleva impuesto', () => {
    const texto = textoDe({ sentido: 'entra', mide: 'solo_dinero' });

    expect(texto).toBe('Deja de esperarse y no se suma: el saldo de hoy ya debe tenerlo.');
  });

  it('con plazo dice el mes en que de verdad sale o entra el dinero', () => {
    const mover = marcaNueva(abono, '2027-05-10', 'mover');

    expect(consecuencia(mover, false).join(' ')).toContain('queda para junio 2027 y el dinero sale en julio 2027');
    expect(avisoDeMovido(abono, '2027-05-01')).toBe('Queda para mayo 2027 y el dinero sale en junio 2027.');
    expect(notaDePlazo(abono, '2027-05-10')).toBe('Si es este mes, el dinero sale en junio 2027.');
    expect(avisoDeMovido({ ...abono, sentido: 'entra' }, '2027-05-01')).toContain('el dinero entra en junio 2027');
  });

  it('sin plazo habla solo del mes elegido', () => {
    expect(avisoDeMovido(pendiente, '2027-05-01')).toBe('Se cuenta en mayo 2027.');
    expect(notaDePlazo(pendiente, '2027-05-10')).toBeNull();
  });
});
