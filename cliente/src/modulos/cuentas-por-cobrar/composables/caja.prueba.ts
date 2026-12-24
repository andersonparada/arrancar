import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { Arqueo, ResumenDelTurno, Turno } from '../servicios/tipos-de-caja';
import { arqueoDeCierreVigente, filasDelResumen, ultimoTurnoCerrado } from './datos-del-turno';
import {
  chequesContados,
  cuerpoDelArqueo,
  diferenciaDelConteo,
  edicionDeArqueo,
  efectivoContado,
  faltantesDelArqueo,
  unidadesDe,
} from './edicion-de-arqueo';
import {
  cuerpoDelMovimiento,
  edicionDeMovimiento,
  faltantesDelMovimiento,
  llevaComprobante,
  llevaConcepto,
} from './edicion-de-movimiento';
import { hashDeAnulacionDeArqueo, hashDeMovimiento, sha256Hex } from './hash-de-operacion';
import { conAutorizacion } from './usar-autorizacion';

describe('movimiento de caja', () => {
  it('pide monto, medio y, en ingresos y gastos, el concepto', () => {
    const faltantes = faltantesDelMovimiento(edicionDeMovimiento('gasto'));
    expect(Object.keys(faltantes).sort()).toEqual(['conceptoId', 'medioId', 'monto']);
    expect(Object.keys(faltantesDelMovimiento(edicionDeMovimiento('retiro'))).sort()).toEqual(['medioId', 'monto']);
  });

  it('rechaza montos en cero, negativos o con más de dos decimales', () => {
    for (const monto of ['0', '-5', '1.234', 'abc']) {
      const edicion = { ...edicionDeMovimiento('retiro'), medioId: 'm', monto };
      expect(faltantesDelMovimiento(edicion).monto, monto).toBeTruthy();
    }
    expect(faltantesDelMovimiento({ ...edicionDeMovimiento('retiro'), medioId: 'm', monto: '15.5' })).toEqual({});
  });

  it('manda el concepto solo en ingresos y gastos y limpia los textos vacíos', () => {
    const base = {
      ...edicionDeMovimiento('retiro'),
      medioId: 'm',
      monto: ' 50.00 ',
      conceptoId: 'c',
      descripcion: ' ',
    };
    const cuerpo = cuerpoDelMovimiento(base, 't1', 'clave');
    expect(cuerpo).toMatchObject({ monto: '50.00', conceptoId: null, descripcion: null, claveDeIdempotencia: 'clave' });
    expect(cuerpoDelMovimiento({ ...base, tipo: 'gasto' }, 't1', 'clave').conceptoId).toBe('c');
  });

  it('dice qué tipos llevan concepto y comprobante', () => {
    expect([llevaConcepto('ingreso'), llevaConcepto('traslado')]).toEqual([true, false]);
    expect([llevaComprobante('deposito'), llevaComprobante('retiro')]).toEqual([true, false]);
  });
});

describe('arqueo', () => {
  it('suma las denominaciones por su cantidad', () => {
    const edicion = { ...edicionDeArqueo(), cantidades: { '100.00': 3, '0.25': '5', '1.00': '' } };
    expect(efectivoContado(edicion)).toBe(30125);
  });

  it('entiende solo enteros de cero en adelante; vacío es cero', () => {
    expect([unidadesDe(''), unidadesDe(4), unidadesDe('2.5'), unidadesDe('-1')]).toEqual([0, 4, null, null]);
  });

  it('compara con lo esperado, y no inventa nada si es ciego', () => {
    expect(diferenciaDelConteo(10000, '100.00')).toEqual({ monto: '0.00', tipo: 'cuadra' });
    expect(diferenciaDelConteo(9950, '100.00')).toEqual({ monto: '0.50', tipo: 'faltante' });
    expect(diferenciaDelConteo(10100, '100.00')).toEqual({ monto: '1.00', tipo: 'sobrante' });
    expect(diferenciaDelConteo(10000, null)).toBeNull();
  });

  it('pide corregir cantidades y cheques incompletos', () => {
    const edicion = {
      ...edicionDeArqueo(),
      cantidades: { '50.00': '1.5' },
      cheques: [{ numero: '', banco: 'Banrural', monto: '10' }],
    };
    expect(Object.keys(faltantesDelArqueo(edicion)).sort()).toEqual(['cheques', 'conteo']);
  });

  it('envía solo lo contado y suma los cheques', () => {
    const edicion = {
      ...edicionDeArqueo(),
      cantidades: { '20.00': 2, '10.00': 0 },
      cheques: [{ numero: '12', banco: ' Industrial ', monto: '75.50' }],
      otrosMedios: { tarjeta: '300.00', transferencia: '' },
      motivoDeDiferencia: '  ',
    };
    expect(chequesContados(edicion)).toBe(7550);
    expect(cuerpoDelArqueo(edicion, 'de_cierre')).toEqual({
      clase: 'de_cierre',
      conteo: [{ denominacion: '20.00', cantidad: 2 }],
      cheques: [{ numero: '12', banco: 'Industrial', monto: '75.50' }],
      otrosMedios: [{ medioId: 'tarjeta', monto: '300.00' }],
      motivoDeDiferencia: null,
    });
  });
});

describe('datos del turno', () => {
  const turno = (id: string, cerradoEn: string | null): Turno =>
    ({ id, estado: cerradoEn ? 'cerrado' : 'abierto', cerradoEn }) as Turno;

  it('reconoce el último turno cerrado', () => {
    const turnos = [turno('a', '2026-11-01T10:00:00Z'), turno('b', '2026-11-03T10:00:00Z'), turno('c', null)];
    expect(ultimoTurnoCerrado(turnos)?.id).toBe('b');
    expect(ultimoTurnoCerrado([])).toBeNull();
  });

  it('suma las partidas por origen y marca las que entran', () => {
    const resumen = {
      partidas: [
        { origen: 'pago_de_venta', medioId: 'm', clase: 'efectivo', monto: '10.50' },
        { origen: 'pago_de_venta', medioId: 'n', clase: 'otro', monto: '4.50' },
        { origen: 'retiro', medioId: 'm', clase: 'efectivo', monto: '5.00' },
      ],
    } as ResumenDelTurno;
    expect(filasDelResumen(resumen)).toEqual([
      { origen: 'pago_de_venta', titulo: 'Cobros de ventas', entra: true, monto: '15.00' },
      { origen: 'retiro', titulo: 'Retiro', entra: false, monto: '5.00' },
    ]);
    expect(filasDelResumen(null)).toEqual([]);
  });

  it('encuentra el arqueo de cierre vigente', () => {
    const arqueo = (clase: Arqueo['clase'], estado: Arqueo['estado']) => ({ clase, estado }) as Arqueo;
    expect(arqueoDeCierreVigente([arqueo('parcial', 'vigente'), arqueo('de_cierre', 'anulada')])).toBeNull();
    expect(arqueoDeCierreVigente([arqueo('de_cierre', 'vigente')])).not.toBeNull();
  });
});

describe('autorización de otra persona', () => {
  it('calcula el sha-256 de la operación tal como lo calcula el servidor', async () => {
    expect(await sha256Hex('hola')).toBe('b221d9dbb083a7f33428d7c2a3c3198ae925614d70210e28716ccaa7cd4ddb79');
    const operacion = { accion: 'retiro', cajaId: 'c', turnoId: 't', medioId: 'm', monto: '1250.50' } as const;
    expect(await hashDeMovimiento(operacion)).toBe('8d531334a81e444e7bf4fb29f5fd9d20d195fec026dd6cc04905a6b3c24854f5');
    expect(await hashDeAnulacionDeArqueo('c', 'a')).toBe(
      '85f9b845161923d3852dac3486728e5dddbf0cbd24fc1aec02a750a5257425f5',
    );
  });

  const pide = new ErrorApi(400, { codigo: 'autorizacion_requerida', mensaje: 'Pida autorización.' });

  it('intenta sin autorización y solo pide una si el servidor la exige', async () => {
    const llamadas: (string | null)[] = [];
    const intentar = async (id: string | null) => {
      llamadas.push(id);
      if (!id) throw pide;
      return 'listo';
    };
    expect(await conAutorizacion(intentar, async () => 'aut-1')).toBe('listo');
    expect(llamadas).toEqual([null, 'aut-1']);
  });

  it('no pide autorización por otros errores ni sigue si se cancela', async () => {
    const otro = new ErrorApi(400, { codigo: 'turno_no_abierto', mensaje: 'x' });
    let pedidas = 0;
    const pedir = async () => {
      pedidas += 1;
      return null;
    };
    await expect(conAutorizacion(() => Promise.reject(otro), pedir)).rejects.toBe(otro);
    expect(pedidas).toBe(0);
    await expect(conAutorizacion(() => Promise.reject(pide), pedir)).rejects.toThrow('falta la autorización');
  });

  it.each(['devolucion_directa_sin_segunda_persona', 'devolucion_requiere_otra_persona'])(
    'con %s pide la autorización y le pasa lo que dijo el servidor',
    async (codigo) => {
      const rechazo = new ErrorApi(422, { codigo, mensaje: 'Otra persona.' });
      const intentar = async (id: string | null) => {
        if (!id) throw rechazo;
        return id;
      };
      let recibido: unknown;
      const pedir = async (error: ErrorApi) => {
        recibido = error;
        return 'aut-2';
      };
      expect(await conAutorizacion(intentar, pedir)).toBe('aut-2');
      expect(recibido).toBe(rechazo);
    },
  );
});
