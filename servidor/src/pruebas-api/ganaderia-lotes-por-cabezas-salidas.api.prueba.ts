import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeLotesPorCabezas, LOTES } from './soporte/escenario-de-lotes-por-cabezas.js';

const entorno = usarEntornoApi();
const e = new EscenarioDeLotesPorCabezas(entorno);
const BAJAS = '/api/ganaderia/bajas';
const COMPRAS = '/api/ganaderia/compras';
const VENTAS = '/api/ganaderia/ventas';
const motivo = { motivo: 'Anotado por error' };

beforeAll(async () => {
  await e.preparar('Cabezas salidas', 'duenocabezassalidas');
});

const comprar = (loteId: string, cabezas: number, cambios: Record<string, unknown> = {}) =>
  e.propietario.post(COMPRAS, {
    claveDeCaptura: randomUUID(),
    fecha: '2026-02-01',
    localidadId: e.finca,
    proveedor: 'Incubadora',
    lineasDeLote: [{ loteId, categoria: 'oveja', cabezas, pesoTotalKg: null }],
    ...cambios,
  });

const vender = (loteId: string, cabezas: number, cambios: Record<string, unknown> = {}) =>
  e.propietario.post(VENTAS, {
    claveDeCaptura: randomUUID(),
    fecha: '2026-03-01',
    cliente: 'Coyote',
    lineasDeLote: [{ loteId, categoria: 'oveja', cabezas }],
    ...cambios,
  });

const darDeBaja = (loteId: string, cambios: Record<string, unknown> = {}) =>
  e.propietario.post(BAJAS, {
    loteId,
    categoria: 'oveja',
    cabezas: 2,
    fecha: '2026-03-01',
    tipo: 'robo',
    detalleDeCausa: 'De noche',
    ...cambios,
  });

const saldos = async (loteId: string) => (await e.propietario.get(`${LOTES}/${loteId}/movimientos`)).cuerpo.saldos;

describe('compra, venta y baja de cabezas', () => {
  it('la compra suma, la venta resta con su baja, y anular la venta devuelve las cabezas', async () => {
    const lote = await e.lote();
    const compra = await comprar(lote, 100);
    expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
    expect(compra.cuerpo.compra).toMatchObject({ cabezas: 100, lineasDeLote: [{ loteId: lote, cabezas: 100 }] });

    const venta = await vender(lote, 60);

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect(venta.cuerpo.venta).toMatchObject({ cabezas: 60, bajas: [{ loteId: lote, cabezas: 60, tipo: 'venta' }] });
    expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 40 }]);
    const anulada = await e.propietario.post(`${VENTAS}/${venta.cuerpo.venta.id}/anulacion`, motivo);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 100 }]);
  });

  it('no anula la compra de la que ya se vendió y dice qué anular antes; sin ventas, la saca del lote', async () => {
    const lote = await e.lote();
    const compra = (await comprar(lote, 50)).cuerpo.compra.id as string;
    const venta = (await vender(lote, 30)).cuerpo.venta.id as string;

    const rechazada = await e.propietario.post(`${COMPRAS}/${compra}/anulacion`, motivo);

    expect(rechazada.cuerpo.error.codigo).toBe('saldo_de_lote_insuficiente');
    expect(rechazada.cuerpo.error.mensaje).toContain('la venta o baja del 01/03/2026');
    await e.propietario.post(`${VENTAS}/${venta}/anulacion`, motivo);
    const anulada = await e.propietario.post(`${COMPRAS}/${compra}/anulacion`, motivo);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await saldos(lote)).toEqual([]);
    const auditada = await comoPropietario<{ anterior: { lineasDeLote: unknown[] } }>(
      `select anterior from core.auditoria where recurso = 'ganaderia.compras' and registro_id = $1`,
      [compra],
    );
    expect(auditada[0]!.anterior.lineasDeLote).toHaveLength(1);
  });

  it('dos ventas a la vez de 6 sobre 10: solo una pasa', async () => {
    const lote = await e.lote();
    await comprar(lote, 10);

    const respuestas = await Promise.all([vender(lote, 6), vender(lote, 6)]);

    expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 422]);
    expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 4 }]);
  });

  it('la venta es de animales o de cabezas; la compra solo entra a lotes propios de la finca', async () => {
    const lote = await e.lote();
    const ajeno = await e.lote({ propiedad: 'de_tercero', propietario: 'Don Chepe' });
    const lejos = await e.lote({ localidadId: e.otraFinca });
    await comprar(lote, 5);

    expect((await vender(lote, 1, { lineasDeLote: [] })).cuerpo.error.codigo).toBe('venta_invalida');
    expect((await comprar(ajeno, 5)).cuerpo.error.codigo).toBe('compra_invalida');
    expect((await comprar(lejos, 5)).cuerpo.error.codigo).toBe('compra_invalida');
  });

  it('la baja de cabezas sale del libro, no se duplica al reintentar y se anula con su auditoría', async () => {
    const lote = await e.lote();
    await comprar(lote, 20);
    const clave = { claveDeCaptura: randomUUID() };

    const baja = await darDeBaja(lote, clave);
    await darDeBaja(lote, clave);

    expect(baja.estado, JSON.stringify(baja.cuerpo)).toBe(201);
    expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 18 }]);
    expect(
      (await darDeBaja(lote, { claveDeCaptura: randomUUID(), tipo: 'devolucion_al_propietario', detalleDeCausa: null }))
        .cuerpo.error.codigo,
    ).toBe('devolucion_solo_de_ganado_ajeno');
    await e.propietario.post(`${BAJAS}/${baja.cuerpo.baja.id}/anulacion`, motivo);
    expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 20 }]);
  });
});

describe('reintento por mala señal de una compra o una venta de cabezas', () => {
  const lineas = (loteA: string, loteB: string, cabezas: number) =>
    [loteA, loteB].map((loteId) => ({ loteId, categoria: 'oveja', cabezas }));
  const total = async (ruta: string) => (await e.propietario.get(ruta)).cuerpo.length as number;

  it('repetir la compra y la venta de dos líneas deja un solo documento y un solo movimiento', async () => {
    const [loteA, loteB] = [await e.lote(), await e.lote()];
    const [compras, ventas] = [await total(COMPRAS), await total(VENTAS)];
    const lineasDeCompra = lineas(loteA, loteB, 50).map((linea) => ({ ...linea, pesoTotalKg: null }));
    const deCompra = { claveDeCaptura: randomUUID(), lineasDeLote: lineasDeCompra };
    const deVenta = { claveDeCaptura: randomUUID(), lineasDeLote: lineas(loteA, loteB, 20) };

    const compradas = [await comprar(loteA, 50, deCompra), await comprar(loteA, 50, deCompra)];
    const vendidas = await Promise.all([vender(loteA, 20, deVenta), vender(loteA, 20, deVenta)]);
    vendidas.push(await vender(loteA, 20, deVenta));

    expect(compradas.map((r) => r.estado)).toEqual([201, 201]);
    expect(vendidas.map((r) => r.estado)).toEqual([201, 201, 201]);
    expect(compradas[1]!.cuerpo.compra.id).toBe(compradas[0]!.cuerpo.compra.id);
    expect(new Set(vendidas.map((r) => r.cuerpo.venta.id)).size).toBe(1);
    expect([await total(COMPRAS), await total(VENTAS)]).toEqual([compras + 1, ventas + 1]);
    for (const lote of [loteA, loteB]) expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 30 }]);
  });

  it('sin clave no guarda, y la misma clave con otro contenido se rechaza', async () => {
    const lote = await e.lote();
    const clave = { claveDeCaptura: randomUUID() };
    await comprar(lote, 10, clave);

    expect((await comprar(lote, 5, { claveDeCaptura: null })).cuerpo.error.codigo).toBe('compra_invalida');
    expect((await vender(lote, 1, { claveDeCaptura: null })).cuerpo.error.codigo).toBe('venta_invalida');
    expect((await comprar(lote, 11, clave)).cuerpo.error.codigo).toBe('clave_de_captura_reutilizada');
    expect((await vender(lote, 10, { ...clave, fecha: '2026-02-01' })).cuerpo.error.codigo).toBe(
      'clave_de_captura_reutilizada',
    );
    expect(await saldos(lote)).toEqual([{ categoria: 'oveja', cabezas: 10 }]);
  });
});

describe('retiro de carne del lote', () => {
  it('10 días aplicados el 1 de abril: el 11 no se vende y el 12 sí; quien recibe 30 lo conserva', async () => {
    const lote = await e.lote();
    const destino = await e.lote();
    await comprar(lote, 100);
    const producto = { nombre: 'Curativo', tipo: 'antibiotico', diasDeRetiroDeLeche: 0, diasDeRetiroDeCarne: 10 };
    const productoId = (await e.propietario.post('/api/ganaderia/productos-sanitarios', producto)).cuerpo.id;
    await e.propietario.post(`${LOTES}/${lote}/aplicaciones`, {
      fecha: '2026-04-01',
      productoId,
      cabezas: 100,
      diasDeRetiroDeCarne: 10,
      diasDeRetiroDeLeche: 0,
    });
    await e.propietario.post(`${LOTES}/${lote}/pasos`, {
      loteDestinoId: destino,
      fecha: '2026-04-05',
      categoria: 'oveja',
      cabezas: 30,
      claveDeCaptura: randomUUID(),
    });

    for (const origen of [lote, destino]) {
      const antes = await vender(origen, 1, { fecha: '2026-04-11' });
      expect(antes.cuerpo.error.codigo).toBe('animal_en_retiro');
      expect((await vender(origen, 1, { fecha: '2026-04-12' })).estado).toBe(201);
    }
    const forzada = await vender(lote, 1, {
      fecha: '2026-04-11',
      forzarRetiro: { motivo: 'Lo autorizó el veterinario' },
    });
    expect(forzada.estado, JSON.stringify(forzada.cuerpo)).toBe(201);
    expect(forzada.cuerpo.venta.bajas[0]).toMatchObject({ retiroForzado: true });
  });
});
