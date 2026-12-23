import { describe, expect, it } from 'vitest';
import type { AjusteDeRenta, PropuestaDeCierre } from '../../servicios/cierres.api';
import {
  ajustesPorRevisar,
  cierreNuevo,
  faltaParaCerrar,
  nombresDeProductos,
  solicitudDeCierre,
} from './edicion-de-cierre';

const ajuste = (cambios: Partial<AjusteDeRenta> = {}): AjusteDeRenta => ({
  ...{
    contratoId: 'k1',
    numeroDeContrato: 1,
    arrendante: 'Pérez',
    articuloId: 'a1',
    articuloNombre: 'Maíz',
    unidad: 'quintal',
  },
  ...{ sentido: 'devengar', cantidad: '10.0000', cantidadPropuesta: '10.0000', valorUnitario: '5.000000' },
  ...{ monto: '50.00', motivo: null, mesDelUltimoDevengo: null, porcentaje: '10', precioPropuesto: null },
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
  diasParaDevengoAntiguo: 90,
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
    expect(faltaParaCerrar(edicion, propuesta())).toMatch(/precio debe ser un número/);
  });

  it('un valor de mercado que no es número también se corrige antes de enviar', () => {
    const edicion = {
      ...cierreNuevo('2026-12-20'),
      ajustes: { k1: { cantidad: '', valorUnitario: '12.', motivo: '' } },
    };
    expect(
      faltaParaCerrar({ ...edicion, ajustes: { k1: { ...edicion.ajustes.k1, valorUnitario: 'a' } } }, propuesta()),
    ).toMatch(/precio debe ser un número/);
    expect(faltaParaCerrar(edicion, propuesta())).toBeNull();
  });
});

describe('renta de un producto distinto del pactado', () => {
  const porConfirmar = propuesta({ ajustesDeRenta: [ajuste({ articuloDistinto: 'por_confirmar' })] });
  const bloqueado = propuesta({ ajustesDeRenta: [ajuste({ articuloDistinto: 'bloqueado' })] });
  const con = (cambios: object) => ({
    ...cierreNuevo('2026-12-20'),
    ajustes: { k1: { cantidad: '', valorUnitario: '', motivo: '', ...cambios } },
  });

  it('no se cierra sin confirmarlo, y la confirmación viaja aunque no se cambie nada más', () => {
    expect(faltaParaCerrar(cierreNuevo('2026-12-20'), porConfirmar)).toMatch(/confirme que ahora se paga con Maíz/);
    expect(faltaParaCerrar(con({ confirmar: true }), porConfirmar)).toBeNull();
    expect(solicitudDeCierre(con({ confirmar: true })).ajustesDeRenta).toEqual([
      { contratoId: 'k1', confirmarArticuloDistinto: true },
    ]);
  });

  it('bloqueado no se confirma: se corrige el contrato o no se paga, con su motivo', () => {
    expect(faltaParaCerrar(con({ confirmar: true }), bloqueado)).toMatch(/no permite pagar con Maíz/);
    expect(faltaParaCerrar(con({ cantidad: '0' }), bloqueado)).toMatch(/por qué baja/);
    expect(faltaParaCerrar(con({ cantidad: '0', motivo: 'No se entregó' }), bloqueado)).toBeNull();
  });
});

describe('qué se puede revisar', () => {
  it('solo se baja lo que falta devengar, no lo que se revierte', () => {
    const lista = propuesta({ ajustesDeRenta: [ajuste(), ajuste({ contratoId: 'k2', sentido: 'revertir' })] });
    expect(ajustesPorRevisar(lista).map((a) => a.contratoId)).toEqual(['k1']);
  });

  it('rotula los productos con el nombre de sus cosechas', () => {
    expect(nombresDeProductos([{ renglones: [{ articuloId: 'a1', articuloNombre: 'Maíz' }] }])).toEqual({ a1: 'Maíz' });
  });
});
