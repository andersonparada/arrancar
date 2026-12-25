import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { AnticipoDelRetiro } from '../../servicios/pagos.tipos';
import { accionesDeEntrega, anticiposPorAsignar, estadoDeLaEntrega } from './anticipos-del-retiro';

beforeEach(() => setActivePinia(createPinia()));

const anticipo = (datos: Partial<AnticipoDelRetiro> = {}): AnticipoDelRetiro => ({
  descuentoId: 'd1',
  trabajadorId: 't1',
  trabajador: 'Juan',
  monto: '100.00',
  entregadoEn: null,
  constancia: null,
  ...datos,
});
const retiro = { estado: 'abierto' as const, custodioUsuarioId: 'u1' };
const quien = { usuarioId: 'u1', asignar: true, entregar: true, anular: true };

describe('accionesDeEntrega', () => {
  it('solo el custodio entrega y quitar no depende de serlo', () => {
    expect(accionesDeEntrega(anticipo(), retiro, quien)).toEqual({ quitar: true, entregar: true, deshacer: false });
    expect(accionesDeEntrega(anticipo(), retiro, { ...quien, usuarioId: 'u2' })).toEqual({
      quitar: true,
      entregar: false,
      deshacer: false,
    });
  });

  it('entregado solo admite deshacer, con permiso, y con el retiro cerrado ya no se toca', () => {
    const nada = { quitar: false, entregar: false, deshacer: false };
    const entregado = anticipo({ entregadoEn: '2026-12-02T10:00:00Z' });
    expect(accionesDeEntrega(entregado, retiro, quien)).toEqual({ ...nada, deshacer: true });
    expect(accionesDeEntrega(entregado, retiro, { ...quien, anular: false })).toEqual(nada);
    expect(accionesDeEntrega(entregado, { ...retiro, estado: 'liquidado' }, quien)).toEqual(nada);
    expect(accionesDeEntrega(anticipo(), { ...retiro, estado: 'liquidado' }, quien)).toEqual(nada);
  });
});

describe('anticiposPorAsignar', () => {
  it('quita los ya asignados y ordena por nombre', () => {
    const porPagar = ['d1', 'd2', 'd3'].map(
      (id) => ({ id, trabajadorId: id, montoTotal: '10.00', fechaDeInicio: '2026-12-01' }) as Descuento,
    );
    const nombres: Record<string, string> = { d2: 'Zoila', d3: 'Ana' };
    const opciones = anticiposPorAsignar(porPagar, [anticipo()], (id) => nombres[id] ?? '');
    expect(opciones.map((o) => o.valor)).toEqual(['d3', 'd2']);
  });

  it('no ofrece el que ya está asignado a otro retiro', () => {
    const asignado = { id: 'd9', trabajadorId: 't9', montoTotal: '10.00', entregaPendiente: true } as Descuento;
    expect(anticiposPorAsignar([asignado], [], () => 'Ana')).toEqual([]);
  });

  it('muestra el día de Guatemala, no el de la hora universal', () => {
    const deNoche = anticipo({ entregadoEn: '2026-12-03T02:00:00Z', constancia: 'firma' });
    expect(estadoDeLaEntrega(deNoche)).toContain('02/12/2026');
  });

  it('dice cómo quedó la entrega', () => {
    expect(estadoDeLaEntrega(anticipo())).toContain('Sin entregar');
    expect(estadoDeLaEntrega(anticipo({ entregadoEn: '2026-12-02T10:00:00Z', constancia: 'huella' }))).toContain(
      'huella',
    );
  });
});
