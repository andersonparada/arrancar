/**
 * La nota de un flete (INV-5e), medida en el mayor: se reparte entre las mismas entradas que lo recibieron, con su tope y
 * su guardia; y el flete facturado desde el inicio sobre el saldo inicial. Con la base real.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  prepararHechosDeInventarios,
  type EscenarioDeHechosDeInventarios,
  type NombreDeCuenta,
} from './soporte/escenario-de-hechos-de-inventarios.js';
import { notaMarcada } from './soporte/escenario-de-notas-de-la-causa.js';
import {
  ANTES,
  articuloConSaldo,
  articuloRecibido,
  elegirMetodo,
  existenciaDe,
  pedirRebaja,
  pedirReparto,
  rebajar,
  repartir,
  sacar,
  sobreFlete,
} from './soporte/escenario-de-notas-sobre-saldos.js';
import {
  lineaDeInventario,
  registrarDocumento,
  RUTA_COSTOS_ADICIONALES,
  RUTA_POR_RECIBIR,
} from './soporte/escenario-de-recepciones.js';
import { descartarResto } from './soporte/escenario-de-restos.js';

const entorno = usarEntornoApi();
const CUENTAS: NombreDeCuenta[] = ['puente', 'inventario', 'gasto'];
let h: EscenarioDeHechosDeInventarios;

const cambioDe = (trabajo: () => Promise<unknown>) => h.cambios(CUENTAS, trabajo);
const opcionesDe = async (lineaId: string) =>
  (await h.propietario.get(`${RUTA_POR_RECIBIR}/${lineaId}/opciones`)).cuerpo;

/** Una factura de Q200.00 de flete; `total` lleva IVA. */
const comprarFlete = () => registrarDocumento(h.e, { lineas: [lineaDeInventario(h.e, '224.00')] });

/** Dos artículos recibidos (Q600.00 y Q400.00) y un flete de Q200.00 del que se reparte `monto`. */
async function mercaderiaConFlete(monto = '200.00') {
  const mercaderia = await registrarDocumento(h.e);
  const a = await articuloRecibido(h, mercaderia.lineaIds[0]!, '600.00');
  const b = await articuloRecibido(h, mercaderia.lineaIds[0]!, '400.00');
  const flete = await comprarFlete();
  const fleteLinea = flete.lineaIds[0]!;
  const reparto = await repartir(h, fleteLinea, { monto, entradas: [a.entradaId, b.entradaId] });
  return { a, b, mercaderia, flete, fleteLinea, repartoId: reparto.id };
}

const anularReparto = (id: string) => h.propietario.post(`${RUTA_COSTOS_ADICIONALES}/${id}/anular`, { motivo: 'Mal' });

describe.each([
  { metodo: 'promedio_ponderado' as const, usuario: 'notaflete' },
  { metodo: 'peps' as const, usuario: 'notafletepeps' },
])('con $metodo', ({ metodo, usuario }) => {
  beforeAll(async () => {
    h = await prepararHechosDeInventarios(entorno, usuario);
    await elegirMetodo(h, metodo);
  });

  it('E4: la nota de un flete completo se reparte por la parte neta, y con ella no se anula el reparto', async () => {
    const { a, b, flete, fleteLinea, repartoId } = await mercaderiaConFlete();
    await sacar(h, a.articuloId, '5');
    const nota = await notaMarcada(h.e, flete.documentoId);
    const lineaId = nota.lineaIds[0]!;
    expect((await opcionesDe(lineaId)).fletes).toMatchObject([
      { lineaId: fleteLinea, repartido: '200.00', neto: '200.00', propuesta: '100.00' },
    ]);

    let rebajaId = '';
    // Sin decir qué rebaja se deduce: esta factura solo tiene el flete.
    const cambios = await cambioDe(async () => (rebajaId = (await rebajar(h, lineaId, { monto: '100.00' })).id));

    expect(cambios).toEqual([10_000, -7_000, -3_000]);
    expect(await existenciaDe(a.articuloId)).toEqual({ cantidad: '5.0000', valor: '330.00' });
    expect(await existenciaDe(b.articuloId)).toEqual({ cantidad: '10.0000', valor: '440.00' });
    expect(await h.saldo('puente')).toBe(0);
    expect((await anularReparto(repartoId)).cuerpo.error.codigo).toBe('costo_adicional_con_rebajas');
    await h.propietario.post(`/api/inventarios/rebajas-de-costo/${rebajaId}/anular`, { motivo: 'Mal' });
    expect((await anularReparto(repartoId)).estado).toBe(200);
    expect(await h.hechosConError()).toEqual([]);
    expect(await cuadreDelKardex(h.e.cuenta.empresaId)).toEqual([]);
  });
});

describe('topes, mercadería con flete y flete en parte', () => {
  beforeAll(async () => {
    h = await prepararHechosDeInventarios(entorno, 'notafletetopes');
    await elegirMetodo(h, 'promedio_ponderado');
  });

  it('una segunda nota sobre el mismo flete respeta el tope neto', async () => {
    const { flete, fleteLinea } = await mercaderiaConFlete();
    const primera = (await notaMarcada(h.e, flete.documentoId, '168.00')).lineaIds[0]!;
    await rebajar(h, primera, { monto: '150.00', sobre: sobreFlete(fleteLinea) });
    const segunda = (await notaMarcada(h.e, flete.documentoId, '56.00')).lineaIds[0]!;

    expect((await opcionesDe(segunda)).fletes).toMatchObject([{ rebajado: '150.00', neto: '50.00' }]);
    await rebajar(h, segunda, { monto: '50.00', sobre: sobreFlete(fleteLinea) });
    expect((await opcionesDe(segunda)).fletes).toEqual([]);
  });

  it('pasar de lo repartido se rechaza', async () => {
    const { flete, fleteLinea } = await mercaderiaConFlete('50.00');
    const lineaId = (await notaMarcada(h.e, flete.documentoId)).lineaIds[0]!;

    const respuesta = await pedirRebaja(h, lineaId, { monto: '50.01', sobre: sobreFlete(fleteLinea) });

    expect(respuesta.cuerpo.error.codigo).toBe('rebaja_mayor_que_lo_repartido');
  });

  it('una factura con mercadería y flete pide decir qué rebaja la nota', async () => {
    const factura = await registrarDocumento(h.e, {
      lineas: [lineaDeInventario(h.e), lineaDeInventario(h.e, '224.00')],
    });
    const [mercaderia, fleteLinea] = factura.lineaIds;
    const { entradaId } = await articuloRecibido(h, mercaderia!, '1000.00');
    await repartir(h, fleteLinea!, { monto: '200.00', entradas: [entradaId] });
    const lineaId = (await notaMarcada(h.e, factura.documentoId)).lineaIds[0]!;

    expect((await pedirRebaja(h, lineaId, { monto: '100.00' })).cuerpo.error.codigo).toBe(
      'aplicacion_de_la_nota_obligatoria',
    );
    await rebajar(h, lineaId, { monto: '100.00', sobre: sobreFlete(fleteLinea!) });
  });

  it('E5: con el flete repartido en parte rebaja su parte y compensa el resto de la nota', async () => {
    const antes = await h.saldo('puente');
    const { flete, fleteLinea } = await mercaderiaConFlete('50.00');
    const lineaId = (await notaMarcada(h.e, flete.documentoId)).lineaIds[0]!;
    expect((await opcionesDe(lineaId)).fletes).toMatchObject([{ propuesta: '25.00' }]);

    await rebajar(h, lineaId, { monto: '25.00', sobre: sobreFlete(fleteLinea) });
    await descartarResto(h.e, fleteLinea, { causa: 'nota_de_credito', monto: '75.00', lineaCompensadaId: lineaId });

    // Quedan Q75.00 del flete por repartir, y eso mismo en el puente.
    expect((await h.saldo('puente')) - antes).toBe(7_500);
    expect(await h.hechosConError()).toEqual([]);
  });
});

describe('flete facturado desde el inicio sobre el saldo inicial', () => {
  beforeAll(async () => {
    h = await prepararHechosDeInventarios(entorno, 'fletesaldo');
    await elegirMetodo(h, 'promedio_ponderado');
  });

  it('se reparte con su aviso, su nota lo rebaja y el saldo no se corrige mientras tanto', async () => {
    const { articuloId, saldoId } = await articuloConSaldo(h, '100', '1000.00');
    const flete = await comprarFlete();
    const fleteLinea = flete.lineaIds[0]!;

    const respuesta = await pedirReparto(h, fleteLinea, { monto: '200.00', entradas: [saldoId] });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.avisos).toContain('Confirme que el saldo inicial no traía ya este flete.');
    expect(await existenciaDe(articuloId)).toEqual({ cantidad: '100.0000', valor: '1200.00' });
    const eliminado = await h.propietario.delete(`/api/inventarios/saldos-iniciales/${saldoId}`);
    expect(eliminado.cuerpo.error.codigo).toBe('saldo_inicial_con_documentos');

    const lineaId = (await notaMarcada(h.e, flete.documentoId)).lineaIds[0]!;
    expect(await cambioDe(() => rebajar(h, lineaId, { monto: '100.00' }))).toEqual([10_000, -10_000, 0]);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('el de una factura anterior al inicio se rechaza', async () => {
    const { saldoId } = await articuloConSaldo(h, '10', '100.00');
    const flete = await registrarDocumento(h.e, { ...ANTES, lineas: [lineaDeInventario(h.e, '224.00')] });

    const datos = { monto: '200.00', entradas: [saldoId] };
    const respuesta = await pedirReparto(h, flete.lineaIds[0]!, datos);

    expect([HOY > ANTES.fechaEmision, respuesta.cuerpo.error.codigo]).toEqual([true, 'flete_anterior_al_inicio']);
  });
});
