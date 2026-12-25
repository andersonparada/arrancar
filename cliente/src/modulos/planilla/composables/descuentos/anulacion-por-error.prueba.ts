/** PL-8g (§37.27): el anticipo cargado como saldo, el efectivo que vuelve con Bancos activo y la fecha tope. */
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { erroresPorError } from './anulacion-por-error';
import {
  cierreAbierto,
  confirmacionDelCierre,
  datosDeAnulacion,
  erroresDelCierre,
  preguntaPorLaCaja,
  type EdicionDeCierre,
} from './cierre-de-descuento';
import { resumenDelCierre } from './resumen-del-cierre';

const descuento = (datos: Partial<Descuento> = {}): Descuento =>
  ({
    trabajadorId: 't1',
    clase: 'anticipo',
    estado: 'vigente',
    movimientoId: null,
    formaDePago: 'efectivo_sin_banco',
    montoTotal: '500.00',
    fechaDePago: '2026-07-10',
    fechaDeInicio: '2026-07-10',
    diaDeRegistroDeLaEntrega: '2026-07-15',
    saldo: '500.00',
    ...datos,
  }) as Descuento;

const porError = (datos: Partial<Descuento> = {}, bancosActivo = false): EdicionDeCierre => ({
  ...cierreAbierto('anular', descuento(datos), { persona: 'Juan', bancosActivo }),
  motivo: 'Se anotó en otra persona',
  causa: 'registro_por_error',
});

const conRespuesta = (edicion: EdicionDeCierre, dinero: 'no_salio' | 'a_otra_persona', monto = '500.00') => ({
  ...edicion,
  porError: { ...edicion.porError, dinero, monto, trabajadorId: 't2' },
});

const resumenDe = ({ causa, porError: respuesta, persona, bancosActivo, descuento: de }: EdicionDeCierre) =>
  resumenDelCierre(de!, 'anular', { causa, porError: respuesta, persona, bancosActivo }).join(' ');

beforeEach(() => setActivePinia(createPinia()));

describe('el anticipo cargado como saldo inicial', () => {
  const cargado = () => porError({ formaDePago: null, fechaDePago: null, fechaDeEntregaAnterior: '2025-06-02' });

  it('no pregunta por la caja ni pide el correcto, y envía solo motivo y causa', () => {
    const edicion = conRespuesta(cargado(), 'a_otra_persona');

    expect(preguntaPorLaCaja(edicion)).toBe(false);
    expect(erroresDelCierre(edicion)).toEqual({});
    expect(datosDeAnulacion(edicion)).toEqual({ motivo: edicion.motivo, causa: 'registro_por_error' });
  });

  it('explica que no mueve la caja y cómo cargar a la otra persona, sin hablar de reversa', () => {
    const texto = resumenDe(cargado());

    expect(texto).toContain('anularlo no mueve dinero de la caja ni hace partida. A Juan ya no se le descontará');
    expect(texto).toContain('cargue su anticipo con el Excel de descuentos');
    expect(texto).toContain('registre un abono');
    expect(texto).toContain('Se le perdona al trabajador');
    expect(texto).not.toContain('reversa');
  });
});

describe('el efectivo que vuelve a la caja con Bancos activo', () => {
  it('se avisa en «No salió» y con un monto menor, antes de confirmar', () => {
    const noSalio = resumenDe(conRespuesta(porError({}, true), 'no_salio'));
    const menor = conRespuesta(porError({}, true), 'a_otra_persona', '400.00');

    expect(noSalio).toContain('clasifique el depósito contra la caja general de planilla');
    expect(noSalio).toContain('Si el dinero no está, no use esta respuesta.');
    expect(resumenDe(menor)).toContain('Cuente el efectivo. Si está, deposítelo');
    expect(confirmacionDelCierre(menor)).toContain('deposítelo');
  });

  it('sin Bancos o con el mismo monto no se avisa', () => {
    expect(resumenDe(conRespuesta(porError(), 'no_salio'))).not.toContain('deposítelo');
    expect(resumenDe(conRespuesta(porError({}, true), 'a_otra_persona'))).not.toContain('deposítelo');
  });
});

describe('la fecha de la entrega a la otra persona', () => {
  it('propone la del original y no pasa del día en que se registró', () => {
    const edicion = conRespuesta(porError(), 'a_otra_persona').porError;
    const original = descuento();

    expect(edicion.fecha).toBe('2026-07-10');
    expect(erroresPorError({ ...edicion, fecha: '2026-07-15' }, original).fecha).toBeUndefined();
    expect(erroresPorError({ ...edicion, fecha: '2026-07-16' }, original).fecha).toContain('regístrelo como un');
  });
});

describe('mientras no se sabe de dónde salió el efectivo', () => {
  const edicion = conRespuesta(porError({}, true), 'no_salio');
  const resumenCon = (procedencia: EdicionDeCierre['procedencia']) =>
    resumenDelCierre(edicion.descuento!, 'anular', {
      ...{ causa: edicion.causa, porError: edicion.porError, bancosActivo: true, procedencia },
    }).join(' ');

  it('no dice qué hacer con él, y si no se pudo averiguar lo dice', () => {
    expect(resumenCon('averiguando')).not.toContain('deposítelo');
    expect(resumenCon('no_se_sabe')).toContain('No se pudo averiguar de dónde salió');
    expect(resumenCon('no_se_sabe')).not.toContain('caja general');
    expect(resumenCon('sabida')).toContain('caja general');
  });

  it('la confirmación del monto menor no dice a dónde vuelve', () => {
    const menor = {
      ...conRespuesta(porError({}, true), 'a_otra_persona', '300.00'),
      procedencia: 'no_se_sabe' as const,
    };

    expect(confirmacionDelCierre(menor)).toContain('vuelven: cuente el efectivo');
  });
});
