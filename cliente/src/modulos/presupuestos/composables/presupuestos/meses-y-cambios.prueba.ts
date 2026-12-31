import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { cambioNuevo, destinosDe, solicitudDeCambio, vigenteTrasElCambio } from './cambio';
import { datosDePresupuesto, edicionDeDatos, opcionesDeInicio } from './edicion-de-datos';
import { mesesDe, mesSiguiente } from './meses';
import { renglonDePrueba as r } from './renglon.soporte';

const hoy = new Date(2026, 11, 28);

describe('meses y datos del presupuesto', () => {
  it('un presupuesto nuevo empieza el mes que viene y dura un año', () => {
    expect(mesSiguiente(hoy)).toBe('2027-01-01');
    expect(edicionDeDatos(undefined, hoy)).toEqual({
      nombre: 'Presupuesto 2027',
      mesInicial: '2027-01-01',
      meses: 12,
    });
    expect(mesesDe('2027-11-01', 3)).toEqual(['2027-11-01', '2027-12-01', '2028-01-01']);
  });

  it('el mes ya elegido siempre está entre las opciones', () => {
    expect(opcionesDeInicio('2020-01-01', hoy)[0]?.valor).toBe('2020-01-01');
    expect(datosDePresupuesto({ nombre: ' A ', mesInicial: '2027-01-01', meses: '6' })).toMatchObject({
      nombre: 'A',
      meses: 6,
    });
  });
});

describe('cambios a lo aprobado', () => {
  beforeEach(() => setActivePinia(createPinia()));
  const origen = r({ id: 'a', montoVigente: '100.00' });
  const edicion = { ...cambioNuevo(origen), monto: '30' };

  it('dice en cuánto quedará', () => {
    expect(vigenteTrasElCambio(edicion)).toBe('130.00');
    expect(vigenteTrasElCambio({ ...edicion, clase: 'reduccion' })).toBe('70.00');
    expect(vigenteTrasElCambio({ ...edicion, monto: '' })).toBeNull();
  });

  it('solo traslada entre lo que mide lo mismo y solo entonces manda destino', () => {
    const otros = [origen, r({ id: 'b' }), r({ id: 'c', mide: 'compra' })];

    expect(destinosDe(origen, otros).map((d) => d.valor)).toEqual(['b']);
    expect(solicitudDeCambio({ ...edicion, renglonDestinoId: 'b' })).toMatchObject({
      renglonDestinoId: null,
      motivo: null,
    });
  });
});
