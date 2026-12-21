import { describe, expect, it } from 'vitest';
import type { AjusteDeRenta, PropuestaDeCierre } from '../../servicios/cierres.api';
import {
  ajustesPorRevisar,
  cierreNuevo,
  faltaParaCerrar,
  nombresDeProductos,
  preciosPorAnotar,
  solicitudDeCierre,
} from './edicion-de-cierre';

const ajuste = (cambios: Partial<AjusteDeRenta> = {}): AjusteDeRenta => ({
  contratoId: 'k1',
  sentido: 'devengar',
  cantidad: '10.0000',
  cantidadPropuesta: '10.0000',
  valorUnitario: '5.000000',
  monto: '50.00',
  motivo: null,
  ...cambios,
});

const propuesta = (cambios: Partial<PropuestaDeCierre> = {}): PropuestaDeCierre => ({
  fecha: '2026-12-20',
  fechaSugerida: null,
  diferencia: null,
  ajustado: null,
  deterioro: null,
  ajustesDeRenta: [],
  preciosDeReferencia: [],
  avisos: [],
  rechazoDeFecha: null,
  ...cambios,
});

describe('solicitud del cierre', () => {
  it('con la fecha de hoy y sin cambios solo manda la fecha', () => {
    expect(solicitudDeCierre(cierreNuevo('2026-12-20'))).toEqual({ fecha: '2026-12-20' });
  });

  it('con la última cosecha no manda fecha', () => {
    const edicion = { ...cierreNuevo('2026-12-20'), modo: 'ultima_cosecha' as const };
    expect(solicitudDeCierre(edicion)).toEqual({ enLaFechaDeLaUltimaCosecha: true });
  });

  it('manda solo los precios y ajustes que el operador cambió', () => {
    const edicion = {
      ...cierreNuevo('2026-12-20'),
      precios: { a1: ' 12.50 ', a2: '' },
      ajustes: {
        k1: { cantidad: '4', valorUnitario: '', motivo: 'Se perdió la cosecha' },
        k2: { cantidad: '', valorUnitario: '', motivo: '' },
      },
    };
    expect(solicitudDeCierre(edicion)).toMatchObject({
      preciosEnFinca: [{ articuloId: 'a1', precio: '12.50' }],
      ajustesDeRenta: [{ contratoId: 'k1', cantidad: '4', motivo: 'Se perdió la cosecha' }],
    });
  });
});

describe('qué falta para cerrar', () => {
  it('espera la propuesta', () => {
    expect(faltaParaCerrar(cierreNuevo('2026-12-20'), null)).toMatch(/Espere/);
  });

  it('no deja cerrar con una fecha rechazada y dice cómo corregir', () => {
    const rechazada = propuesta({ rechazoDeFecha: { codigo: 'x', mensaje: 'El mes está cerrado.' } });
    expect(faltaParaCerrar(cierreNuevo('2026-12-20'), rechazada)).toMatch(/El mes está cerrado\. Elija otra fecha/);
  });

  it('pide el motivo cuando se baja la renta', () => {
    const conAjuste = propuesta({ ajustesDeRenta: [ajuste()] });
    const edicion = {
      ...cierreNuevo('2026-12-20'),
      ajustes: { k1: { cantidad: '3', valorUnitario: '', motivo: '' } },
    };
    expect(faltaParaCerrar(edicion, conAjuste)).toMatch(/motivo/);
    edicion.ajustes.k1.motivo = 'Cosecha menor';
    expect(faltaParaCerrar(edicion, conAjuste)).toBeNull();
  });

  it('un precio que no es número se corrige antes de enviar', () => {
    const edicion = { ...cierreNuevo('2026-12-20'), precios: { a1: 'doce' } };
    expect(faltaParaCerrar(edicion, propuesta())).toMatch(/precio en finca/);
  });
});

describe('qué se puede revisar', () => {
  it('solo anota precio de lo que usa el catálogo', () => {
    const lista = propuesta({
      preciosDeReferencia: [
        { articuloId: 'a1', origen: 'anotado', precio: '1.00' },
        { articuloId: 'a2', origen: 'catalogo', precio: null },
      ],
    });
    expect(preciosPorAnotar(lista).map((p) => p.articuloId)).toEqual(['a2']);
  });

  it('solo se baja lo que falta devengar, no lo que se revierte', () => {
    const lista = propuesta({ ajustesDeRenta: [ajuste(), ajuste({ contratoId: 'k2', sentido: 'revertir' })] });
    expect(ajustesPorRevisar(lista).map((a) => a.contratoId)).toEqual(['k1']);
  });

  it('rotula los productos con el nombre de sus cosechas', () => {
    expect(nombresDeProductos([{ renglones: [{ articuloId: 'a1', articuloNombre: 'Maíz' }] }])).toEqual({ a1: 'Maíz' });
  });
});
