import { describe, expect, it } from 'vitest';
import type { Activo } from '../../servicios/activos.api';
import { lineasConBienDeControl, vaABienDeControl } from './bienes-de-control';
import { linea } from './datos-de-prueba.soporte';
import { asignacionInicial } from './edicion-de-capitalizacion';
import { solicitudDeCapitalizacion } from './solicitud-de-capitalizacion';
import { erroresDeCapitalizacion } from './validar-capitalizacion';

const activo = (cambios: Partial<Activo>): Activo =>
  ({ id: 'a1', tipoDeRegistro: 'bien_de_control', altaConjuntaId: null, ...cambios }) as Activo;

const parte = () => ({
  ...asignacionInicial(linea({ lineaId: 'l1', pendiente: '100.00' }), 1),
  destino: 'existente' as const,
  activoId: 'a1',
  conceptoDeGastoId: 'c1',
});

const gastos = {
  l1: {
    pideCausa: false,
    causaPropuesta: null,
    pideConcepto: true,
    conceptoPropuestoId: null,
    conceptos: [{ id: 'c1', nombre: 'Aseo' }],
  },
};

describe('capitalizar a un bien de control', () => {
  it('reconoce el destino nuevo, el que ya existe y la compra conjunta', () => {
    const nuevo = asignacionInicial(linea({ bajoElUmbral: true }), 1);
    expect(vaABienDeControl(nuevo, [])).toBe(true);
    expect(vaABienDeControl(parte(), [activo({})])).toBe(true);
    expect(vaABienDeControl(parte(), [activo({ tipoDeRegistro: 'activo' })])).toBe(false);
    const conjunta = { ...parte(), destino: 'conjunta' as const, altaConjuntaId: 'x' };
    expect(vaABienDeControl(conjunta, [activo({ altaConjuntaId: 'x' })])).toBe(true);
    expect(lineasConBienDeControl([parte(), parte()], [activo({})])).toEqual(['l1']);
  });

  it('manda el concepto solo a un bien de control', () => {
    const contexto = { lineas: [linea({ lineaId: 'l1' })], clases: [], activos: [activo({})] };
    expect(solicitudDeCapitalizacion([parte()], contexto)[0]!.conceptoDeGastoId).toBe('c1');
    const normal = { ...contexto, activos: [activo({ tipoDeRegistro: 'activo' })] };
    expect(solicitudDeCapitalizacion([parte()], normal)[0]!.conceptoDeGastoId).toBeNull();
  });

  it('pide el concepto solo cuando el servidor lo pide', () => {
    const contexto = { lineas: [linea({ lineaId: 'l1', pendiente: '100.00' })], clases: [], activos: [activo({})] };
    const sin = { ...parte(), monto: '100.00', conceptoDeGastoId: null };
    expect(erroresDeCapitalizacion([sin], { ...contexto, gastos })['1.conceptoDeGastoId']).toBeDefined();
    expect(erroresDeCapitalizacion([sin], contexto)).toEqual({});
  });
});
