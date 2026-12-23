import { describe, expect, it } from 'vitest';
import type { FilaDeReporte } from '../dto/reporte.dto.js';
import { conDeterioro, LEYENDA_DEL_DETERIORO } from './deterioro-del-reporte.js';

const cerrada = (cambios: FilaDeReporte): FilaDeReporte => ({
  ciclo: 'CE-1',
  gastado: '80000.00',
  perdidas: null,
  trasladado: null,
  presupuestoTotal: '100000.00',
  presupuestoPosterior: null,
  valorNeto: '90000.00',
  conPerdidas: 'no',
  sinCerrar: 'no',
  ...cambios,
});

const NOTA_DE_CERRADOS = (ciclos: string) =>
  `Ya cerrados: su deterioro es el que midió el cierre, no una estimación. Véalo en la columna «Deterioro del cierre» de la hoja de costo o en la pestaña «Cierre» del ciclo: ${ciclos}.`;

describe('deterioro del reporte con ciclos cerrados', () => {
  it('sin presupuesto, sin precio o con pérdidas salen vacíos y solo en la nota de cerrados', () => {
    const filas = [
      cerrada({ ciclo: 'SIN-PRESUPUESTO', presupuestoTotal: null }),
      cerrada({ ciclo: 'SIN-PRECIO', valorNeto: null }),
      cerrada({ ciclo: 'CON-PERDIDAS', perdidas: '80000.00', conPerdidas: 'si' }),
    ];

    const resultado = conDeterioro(filas, true);

    expect(resultado.filas.map((f) => f.deterioroPosible)).toEqual([null, null, null]);
    expect(resultado.notas).toEqual([
      LEYENDA_DEL_DETERIORO,
      NOTA_DE_CERRADOS('SIN-PRESUPUESTO, SIN-PRECIO, CON-PERDIDAS'),
    ]);
  });

  it('una formación trasladada y cerrada solo sale en la nota de Activos fijos', () => {
    const resultado = conDeterioro([cerrada({ ciclo: 'FOR', trasladado: '80000.00' })], true);

    expect(resultado.notas).toEqual([
      LEYENDA_DEL_DETERIORO,
      'Ya trasladados a Activos fijos, su deterioro se revisa allí: FOR.',
    ]);
  });

  it('una formación cerrada por pérdida total, sin traslado, solo sale en la nota de cerrados', () => {
    const perdida = cerrada({ ciclo: 'FOR-P', perdidas: '80000.00', conPerdidas: 'si', valorNeto: null });

    const resultado = conDeterioro([perdida], true);

    expect(resultado.filas[0]!.deterioroPosible).toBeNull();
    expect(resultado.notas).toEqual([LEYENDA_DEL_DETERIORO, NOTA_DE_CERRADOS('FOR-P')]);
  });
});

describe('el aviso de pérdidas', () => {
  it('no sale para la formación sin cerrar ya trasladada a Activos fijos, y vuelve si el traslado se revierte', () => {
    const abierta = cerrada({ ciclo: 'FOR', sinCerrar: 'si', conPerdidas: 'si', perdidas: '1000.00' });

    const trasladada = conDeterioro([{ ...abierta, trasladado: '80000.00' }], true);
    const revertida = conDeterioro([{ ...abierta, trasladado: '0.00' }], true);

    expect(trasladada.notas).toEqual([
      LEYENDA_DEL_DETERIORO,
      'Ya trasladados a Activos fijos, su deterioro se revisa allí: FOR.',
    ]);
    expect(revertida.notas.join(' ')).toContain('Hay pérdidas registradas (FOR)');
  });
});
