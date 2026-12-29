import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Renglon } from '../../servicios/presupuestos.api';
import type { Rubro } from '../../servicios/rubros.api';
import {
  faltantesDeNoPrevisto,
  mesPorOmision,
  noPrevistoNuevo,
  origenesDe,
  solicitudDeNoPrevisto,
} from './no-previsto';

const renglon = (id: string, mide: string, montoVigente: string) =>
  ({ id, mide, montoVigente, rubroNombre: id, mes: '2027-01-01', descripcion: null }) as Renglon;
const MESES = ['2027-01-01', '2027-02-01'];

describe('agregar algo no previsto', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('propone el mes de hoy si el presupuesto lo cubre', () => {
    const hoy = (instante: string) => mesPorOmision(MESES, 'America/Guatemala', new Date(instante));

    expect(hoy('2027-02-20T12:00:00Z')).toBe('2027-02-01');
    expect(hoy('2028-02-20T12:00:00Z')).toBe('2027-01-01');
  });

  it('el mes es el de la hora de Guatemala, no el de UTC', () => {
    const hoy = (instante: string) => mesPorOmision(MESES, 'America/Guatemala', new Date(instante));

    expect(hoy('2027-02-01T05:59:00Z')).toBe('2027-01-01');
    expect(hoy('2027-02-01T06:00:00Z')).toBe('2027-02-01');
  });

  it('solo puede salir de un renglón que mida lo mismo y tenga algo', () => {
    const renglones = [
      renglon('luz', 'gasto', '100.00'),
      renglon('agua', 'gasto', '0.00'),
      renglon('v', 'ingreso', '5'),
    ];

    expect(origenesDe({ mide: 'gasto' } as Rubro, renglones).map((o) => o.valor)).toEqual(['luz']);
    expect(origenesDe(undefined, renglones)).toEqual([]);
  });

  it('pide el rubro y cuánto es, y envía la misma clave mientras la ventana siga abierta', () => {
    const edicion = noPrevistoNuevo(true, '2027-01-01');

    expect(Object.keys(faltantesDeNoPrevisto(edicion))).toEqual(['rubroId', 'monto']);
    const lleno = { ...edicion, rubroId: 'r', monto: ' 250 ' };
    expect(faltantesDeNoPrevisto(lleno)).toEqual({});
    expect(solicitudDeNoPrevisto(lleno)).toMatchObject({
      monto: '250',
      descripcion: null,
      renglonOrigenId: null,
      claveDeIdempotencia: edicion.clave,
    });
  });
});
