/**
 * «Me llegó» con más entradas que el tope de las listas (ME-LLEGO, B5): lo pendiente no se pierde, lo ligado se sigue
 * pudiendo devolver, «Por recibir» pregunta solo por proveedores y la lista dice lo mismo que cada ficha.
 */
import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { bdPropietario } from '../modulos/core/base-datos/sembrado-de-prueba.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { bien, cuerpoDeLiga, EscenarioDeLigas } from './soporte/escenario-de-ligas.js';
import { anotar, cuerpoDeDevolucion, RUTA_POR_FACTURAR } from './soporte/escenario-de-por-facturar.js';

const entorno = usarEntornoApi();
let l: EscenarioDeLigas;

beforeAll(async () => {
  l = await EscenarioDeLigas.preparar(entorno, 'porfacturarvolumen');
});

/** 500 entradas vigentes más nuevas que `entradaId` (mismo día, número mayor): llenan el tope de la lista. */
async function llenarElTope(entradaId: string, desde: number) {
  await bdPropietario.execute(sql`
    insert into inventarios.documentos
      (id, empresa_id, clase, numero, fecha, bodega_id, proveedor_id, cuenta_id, creado_por, actualizado_por)
    select gen_random_uuid(), empresa_id, clase, ${desde}::int + n, fecha, bodega_id, proveedor_id, cuenta_id,
           creado_por, actualizado_por
      from inventarios.documentos, generate_series(1, 500) n
     where id = ${entradaId}::uuid`);
}

const idsDe = (entradas: { id: string }[]) => entradas.map((e) => e.id);
const porLigar = () => bien(l.propietario.get(`${RUTA_POR_FACTURAR}/proveedores-por-ligar`));

describe('la lista, ficha por ficha', () => {
  it('dice de cada entrada lo mismo que su ficha, y a «Por recibir» solo los proveedores con algo pendiente', async () => {
    const devuelta = await l.entrada();
    const parcial = await l.entrada();
    const sinPrecio = await l.proveedor();
    const sinNada = await anotar(sinPrecio, [{ articuloId: await l.articulo(), cantidad: '3' }]);
    const ligada = await l.entrada();
    const factura = await l.factura(ligada.e, ['11200.00']);
    const datos = { movimientoId: ligada.movimientoId, cantidad: '40' };
    await bien(l.ligar(cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos)));
    for (const [caso, cantidad] of [
      [devuelta, '40'],
      [parcial, '5'],
    ] as const) {
      const cuerpo = cuerpoDeDevolucion(caso.movimientoId, cantidad);
      await bien(l.propietario.post(`${RUTA_POR_FACTURAR}/${caso.entrada.id}/devoluciones`, cuerpo));
    }

    const lista = await bien(l.propietario.get(RUTA_POR_FACTURAR));
    const fichas = await Promise.all(lista.map((e: { id: string }) => l.detalle(e.id)));
    const proveedores = await porLigar();

    expect(lista).toEqual(fichas);
    expect(idsDe(lista)).toEqual(
      expect.arrayContaining([devuelta.entrada.id, parcial.entrada.id, sinNada.id, ligada.entrada.id]),
    );
    expect(proveedores.sort()).toEqual([parcial.e.proveedorId, sinPrecio.proveedorId].sort());
  });
});

describe('con más de 500 entradas', () => {
  it('lo pendiente más viejo sigue en la lista, en «¿De qué entrada es?» y en «Por recibir»', async () => {
    const { e, entrada } = await l.entrada();
    const otra = await l.proveedor();
    const relleno = await anotar(otra, [{ articuloId: await l.articulo(), cantidad: '1' }]);
    await llenarElTope(relleno.id, 1000);
    const factura = await l.factura(e, ['11200.00']);

    const lista = await bien(l.propietario.get(RUTA_POR_FACTURAR));
    const paraLigar = await bien(
      l.propietario.get(`${RUTA_POR_FACTURAR}/para-ligar?documentoDeCompraId=${factura.documentoId}`),
    );

    expect(idsDe(lista)).toContain(entrada.id);
    expect(idsDe(paraLigar.entradas)).toEqual([entrada.id]);
    expect(await porLigar()).toContain(e.proveedorId);
  });

  it('lo ligado de una entrada vieja se sigue pudiendo devolver de su factura', async () => {
    const { e, entrada, movimientoId } = await l.entrada();
    const factura = await l.factura(e, ['11200.00']);
    const datos = { movimientoId, cantidad: '40' };
    await bien(l.ligar(cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos)));
    await llenarElTope(entrada.id, 2000);

    const recibido = await bien(
      l.propietario.get(`/api/inventarios/recepciones?documentoDeCompraId=${factura.documentoId}`),
    );

    expect(recibido).toMatchObject([{ id: entrada.id, renglones: [{ movimientoId, cantidad: '40.0000' }] }]);
  });
});
