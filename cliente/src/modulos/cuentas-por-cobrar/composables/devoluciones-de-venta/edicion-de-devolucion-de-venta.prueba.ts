import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DatosParaDevolver, LineaParaDevolver } from '../../servicios/devoluciones-de-venta.api';
import {
  comoCantidad,
  diezmilesimas,
  montoDeLaParte,
  todoLoPorDevolver,
  totalQueVuelve,
  vuelveTodaLaVenta,
} from './cuentas-de-devolucion';
import { repartoDe, responsableQueAcepta } from './dinero-de-la-devolucion';
import {
  devolucionPedida,
  edicionInicial,
  resumenDeLaDevolucion,
  tipoDeNotaPropuesto,
} from './edicion-de-devolucion-de-venta';
import { erroresDeLaDevolucion } from './errores-de-la-devolucion';

const linea = (cambios: Partial<LineaParaDevolver> = {}): LineaParaDevolver => ({
  ...{ lineaId: 'l1', lineaDeComboId: null, descripcion: 'Maíz', tipo: 'articulo', porDescargar: false },
  ...{ vendida: '10.0000', devuelta: '0.0000', porDevolver: '10.0000', total: '1120.00', devuelto: '0.00' },
  salidas: [{ movimientoDeSalidaId: 's1', lote: null, porDevolver: '10.0000' }],
  ...cambios,
});

const datos = (cambios: Partial<DatosParaDevolver> = {}): DatosParaDevolver => ({
  ...{ ventaId: 'v1', clase: 'control', numeroImpreso: 'CV-1', fecha: '2026-02-01', nombreDelCliente: 'Juan' },
  ...{
    total: '1120.00',
    deudaDeLaVenta: '0.00',
    retenido: '0.00',
    maximoPorDevolver: '1120.00',
    lineas: [linea()],
    destinosPosibles: ['entregar'],
  },
  ...{ pagadaConCheque: false, plazoVencido: false, montoSinAutorizacion: '0.00' },
  entrega: {
    deTurno: true,
    turno: { id: 't1', responsableId: 'u1', responsable: 'ana' },
    medios: [{ id: 'efe', nombre: 'Efectivo', esEfectivo: true, esCheque: false }],
    mediosDelPago: ['efe'],
    bancos: null,
  },
  ...cambios,
});

const escrita = (d: DatosParaDevolver, cambios = {}) => ({
  ...edicionInicial(d, { hoy: '2026-02-03' }),
  cantidades: { l1: '3' },
  motivo: 'Sobró',
  ...cambios,
});

beforeEach(() => setActivePinia(createPinia()));

describe('lo que vuelve', () => {
  it('lee y escribe cantidades con cuatro decimales', () => {
    expect([diezmilesimas('2.5'), diezmilesimas(''), diezmilesimas('a')]).toEqual([25_000, 0, null]);
    expect(comoCantidad(25_000)).toBe('2.5');
  });

  it('3 quintales de 10 a Q112.00 son Q336.00', () => {
    expect(montoDeLaParte(linea(), 30_000)).toBe(33_600);
  });

  it('Q100.00 en tres partes: 33.33 + 33.34 + 33.33', () => {
    const tres = { vendida: '3.0000', total: '100.00' };
    const partes = [
      montoDeLaParte(linea(tres), 10_000),
      montoDeLaParte(linea({ ...tres, devuelta: '1.0000', devuelto: '33.33' }), 10_000),
      montoDeLaParte(linea({ ...tres, devuelta: '2.0000', devuelto: '66.67' }), 10_000),
    ];
    expect(partes).toEqual([3333, 3334, 3333]);
  });

  it('«Todo» llena lo que falta y avisa que vuelve la venta entera', () => {
    const d = datos();
    const todo = todoLoPorDevolver(d);
    expect(totalQueVuelve(d, todo)).toBe(112_000);
    expect(vuelveTodaLaVenta(d, todo)).toBe(true);
  });
});

describe('el dinero', () => {
  const libre = { destino: null, chequeConfirmado: false, medioId: null };

  it('primero baja la deuda y solo el sobrante se entrega', () => {
    const reparto = repartoDe(datos({ deudaDeLaVenta: '120.00' }), 33_600, libre);
    expect(reparto).toMatchObject({ aLaDeuda: 12_000, sobrante: 21_600, entregado: 21_600 });
  });

  it('con dos salidas posibles no marca ninguna', () => {
    const reparto = repartoDe(datos({ destinosPosibles: ['entregar', 'a_favor'] }), 100, libre);
    expect(reparto.destino).toBeNull();
  });

  it('con cheque sin confirmar solo queda a favor; confirmado, también se entrega', () => {
    const conCheque = datos({ pagadaConCheque: true, destinosPosibles: ['a_favor'] });
    expect(repartoDe(conCheque, 100, libre).destino).toBe('a_favor');
    expect(repartoDe(conCheque, 100, { ...libre, chequeConfirmado: true }).posibles).toEqual(['entregar', 'a_favor']);
  });

  it('pide la aceptación solo si el turno es de otra persona', () => {
    const reparto = repartoDe(datos(), 100, libre);
    expect(responsableQueAcepta(datos(), reparto, 'u1')).toBeNull();
    expect(responsableQueAcepta(datos(), reparto, 'u2')?.responsable).toBe('ana');
  });
});

describe('lo que falta y lo que se manda', () => {
  it('una devolución completa no tiene errores y resume lo que pasará', () => {
    const d = datos();
    expect(erroresDeLaDevolucion(d, escrita(d))).toEqual({});
    expect(devolucionPedida(d, escrita(d), { claveDeIdempotencia: 'k' })).toMatchObject({
      lineas: [{ lineaId: 'l1', cantidad: '3' }],
      destino: 'entregar',
      medioId: 'efe',
      recibidoPor: 'Juan',
      nota: null,
    });
    expect(resumenDeLaDevolucion(d, escrita(d))).toContain('(Efectivo) a Juan.');
  });

  it('no deja pasar más de lo que queda ni seguir sin motivo', () => {
    const d = datos();
    const errores = erroresDeLaDevolucion(d, escrita(d, { cantidades: { l1: '11' }, motivo: '' }));
    expect(errores['linea:l1']).toContain('Solo quedan 10');
    expect(errores.motivo).toBeTruthy();
  });

  it('sin turno abierto no se entrega dinero', () => {
    const d = datos({ entrega: { ...datos().entrega, turno: null } });
    expect(erroresDeLaDevolucion(d, escrita(d)).turno).toBeTruthy();
  });

  it('con varios lotes pide cuánto de cada uno y manda solo los usados', () => {
    const salidas = [
      { movimientoDeSalidaId: 's1', lote: 'L-1', porDevolver: '6.0000' },
      { movimientoDeSalidaId: 's2', lote: 'L-2', porDevolver: '4.0000' },
    ];
    const d = datos({ lineas: [linea({ salidas })] });
    const edicion = escrita(d, { cantidades: {}, lotes: { s2: '2' } });
    expect(devolucionPedida(d, edicion, { claveDeIdempotencia: 'k' }).lineas).toEqual([
      { lineaId: 'l1', cantidad: '2', lotes: [{ movimientoDeSalidaId: 's2', cantidad: '2' }] },
    ]);
    expect(erroresDeLaDevolucion(d, escrita(d, { lotes: { s2: '5' } }))['lote:s2']).toBeTruthy();
  });

  it('un combo vuelve entero', () => {
    const d = datos({ lineas: [linea({ tipo: 'combo', salidas: [] })] });
    expect(erroresDeLaDevolucion(d, escrita(d, { cantidades: { l1: '1.5' } }))['linea:l1']).toContain('entero');
  });

  it('con factura exige la nota por lo mismo que vuelve', () => {
    const d = datos({ clase: 'formal' });
    const nota = { ...escrita(d).nota, serie: 'A', numero: '1', autorizacion: crypto.randomUUID(), total: '300' };
    expect(erroresDeLaDevolucion(d, escrita(d, { nota }))['nota.total']).toContain('336');
    const buena = escrita(d, { nota: { ...nota, total: '336.00' } });
    expect(erroresDeLaDevolucion(d, buena)).toEqual({});
    expect(devolucionPedida(d, buena, { claveDeIdempotencia: 'k' }).nota).toMatchObject({
      tipoDte: 'NCRE',
      total: '336.00',
    });
  });

  it('propone nota de abono para un pequeño contribuyente', () => {
    expect([tipoDeNotaPropuesto('FPEQ'), tipoDeNotaPropuesto('FACT')]).toEqual(['NABN', 'NCRE']);
  });
});

describe('lo que el cliente pagó', () => {
  const escrita = (de: DatosParaDevolver) => ({
    ...edicionInicial(de, { hoy: '2026-02-03' }),
    ...{ cantidades: { [de.lineas[0]!.lineaId]: de.lineas[0]!.porDevolver }, motivo: 'Sobró' },
    ...{ recibidoPor: 'Juan', chequeConfirmado: true },
  });

  it('no deja mandar más de lo que se puede devolver', () => {
    const topado = datos({ maximoPorDevolver: '10.00' });

    expect(erroresDeLaDevolucion(topado, escrita(topado)).lineas).toContain('puede devolver hasta');
    expect(erroresDeLaDevolucion(datos(), escrita(datos())).lineas).toBeUndefined();
  });

  it('dice a quien autoriza que el cheque se dio por cobrado', () => {
    const conCheque = datos({ pagadaConCheque: true });

    expect(resumenDeLaDevolucion(conCheque, escrita(conCheque))).toContain('el cheque del cliente ya se cobró');
    expect(resumenDeLaDevolucion(datos(), escrita(datos()))).not.toContain('cheque');
  });
});
