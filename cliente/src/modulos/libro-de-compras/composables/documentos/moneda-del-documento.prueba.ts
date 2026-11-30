import { describe, expect, it } from 'vitest';
import type { TipoVigenteDeLaOperacion } from '@/modulos/core/utilidades/tipo-de-la-operacion';
import { cuerpoDeDocumento, edicionVacia, type EdicionDeDocumento } from './edicion-de-documento';
import { lineaVacia } from './lineas-del-documento';
import { marcaDeMoneda, monedaParaElCuerpo, pendientesDeMoneda } from './moneda-del-documento';

const tipo = (cambios: Partial<TipoVigenteDeLaOperacion> = {}): TipoVigenteDeLaOperacion => ({
  moneda: 'USD',
  fecha: '2026-11-20',
  fechaDelTipo: '2026-11-20',
  referencia: '7.64489',
  origen: 'banguat',
  exacto: true,
  motivoDelAnterior: null,
  utilizable: true,
  ...cambios,
});

describe('moneda del documento', () => {
  it('rotula con Q el quetzal y con el código las demás', () => {
    expect(marcaDeMoneda('GTQ')).toBe('Q');
    expect(marcaDeMoneda('USD')).toBe('USD');
  });

  it('en quetzales no falta nada', () => {
    expect(pendientesDeMoneda('GTQ', null, false)).toEqual([]);
  });

  it('en otra moneda sin tipo pide esperarlo o cargarlo', () => {
    expect(pendientesDeMoneda('USD', null, false)).toHaveLength(1);
  });

  it('con tipo del día no pide nada', () => {
    expect(pendientesDeMoneda('USD', tipo(), false)).toEqual([]);
  });

  it('con tipo anterior por falta de publicación pide confirmar, y confirmado ya no', () => {
    const anterior = tipo({ exacto: false, fechaDelTipo: '2026-11-18', motivoDelAnterior: 'falta_publicacion' });
    expect(pendientesDeMoneda('USD', anterior, false)).toHaveLength(1);
    expect(pendientesDeMoneda('USD', anterior, true)).toEqual([]);
  });

  it('con tipo anterior por día sin cálculo (fin de semana) no pide confirmar', () => {
    const anterior = tipo({ exacto: false, fechaDelTipo: '2026-11-20', motivoDelAnterior: 'dia_sin_calculo' });
    expect(pendientesDeMoneda('USD', anterior, false)).toEqual([]);
  });

  it('solo manda la moneda cuando no es el quetzal', () => {
    expect(monedaParaElCuerpo('GTQ', true)).toEqual({});
    expect(monedaParaElCuerpo('USD', true)).toEqual({ moneda: 'USD', confirmarTipoAnterior: true });
  });
});

describe('moneda en el cuerpo del documento', () => {
  const completa = (cambios: Partial<EdicionDeDocumento> = {}): EdicionDeDocumento => {
    const edicion = edicionVacia(new Date(2026, 10, 20));
    return {
      ...edicion,
      proveedorId: 'p-1',
      destino: 'cuentas-por-pagar',
      numero: '10',
      lineas: [{ ...lineaVacia(), conceptoId: 'c-1', total: '100' }],
      ...cambios,
    };
  };

  it('en quetzales no manda moneda', () => {
    expect(cuerpoDeDocumento(completa(), [], 'registro')).not.toHaveProperty('moneda');
  });

  it('en otra moneda manda la moneda y la confirmación del tipo anterior', () => {
    const cuerpo = cuerpoDeDocumento(completa({ moneda: 'USD', confirmarTipoAnterior: true }), [], 'registro');
    expect(cuerpo).toMatchObject({ moneda: 'USD', confirmarTipoAnterior: true });
  });
});
