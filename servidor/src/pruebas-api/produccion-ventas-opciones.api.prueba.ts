/** PRO-4d: sabores que se eligen, «sin…» y «Usar otro ingrediente» (`PRODUCCION.md` §8.1 y §14.1, caso C). */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearReceta, publicarReceta, renglon } from './soporte/escenario-de-produccion.js';
import {
  BANDEJA,
  existencias,
  insumo,
  lineasDe,
  prepararVentaConReceta,
  type EscenarioConReceta,
} from './soporte/escenario-de-venta-con-receta.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { crearProducto } from './ventas-con-descarga.soporte.js';
import { P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConReceta;

beforeAll(async () => {
  e = await prepararVentaConReceta(entorno, 'Sabores');
  await comoPropietario(
    'update cuentas_por_cobrar.funciones_de_empresa set cartera = true, credito = true where empresa_id = $1',
    [e.cuenta.empresaId],
  );
});

/** Banano split: 3 bolas a elegir entre fresa, vainilla y chocolate, y una cereza que se puede quitar. */
async function splitConSabores({ sinVainilla = false } = {}) {
  const { unidad, onza } = e.unidades;
  const banano = await insumo(e, { cantidad: '10', costoTotal: '10.00', unidadBaseId: unidad });
  const fresa = await insumo(e, { cantidad: '10', costoTotal: '320.00' });
  const vainilla = await insumo(e, sinVainilla ? null : { cantidad: '10', costoTotal: '300.00' });
  const chocolate = await insumo(e, { cantidad: '10', costoTotal: '360.00' });
  const crema = await insumo(e, { cantidad: '10', costoTotal: '200.00' });
  const cereza = await insumo(e, { cantidad: '10', costoTotal: '5.00', unidadBaseId: unidad });
  const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias, {
    unidadBaseId: unidad,
    tipoDeInventario: 'producto_terminado',
  });
  const bola = (id: string, principal: boolean) => ({
    ...{ articuloId: id, cantidad: '3', unidadId: onza, mermaPorcentaje: '10', principal },
  });
  const receta = await crearReceta(e.cuenta.propietario, {
    ...{ articuloId, nombre: `Split ${articuloId}`, unidadId: unidad, seHace: 'al_vender' },
    renglones: [
      renglon({ articuloId: banano, cantidad: '1', unidadId: unidad }, 'Banano'),
      {
        nombre: 'Bola de helado',
        veces: 3,
        seEligeAlVender: true,
        articulos: [bola(fresa, true), bola(vainilla, false), bola(chocolate, false)],
      },
      renglon({ articuloId: crema, cantidad: '1', unidadId: onza }, 'Crema'),
      { ...renglon({ articuloId: cereza, cantidad: '1', unidadId: unidad }, 'Cereza'), sePuedeQuitar: true },
    ],
  });
  expect(receta.estado, JSON.stringify(receta.cuerpo)).toBe(201);
  expect((await publicarReceta(e.cuenta.propietario, receta.cuerpo.id)).estado).toBe(200);
  const productoId = await crearProducto(e, { tipo: 'platillo', articuloId, descarga: 'receta', precio: '35.00' });
  const renglones = receta.cuerpo.versiones[0].renglones as { id: string; nombre: string }[];
  const de = (nombre: string) => renglones.find((r) => r.nombre === nombre)!.id;
  return {
    ...{ productoId, banano, fresa, vainilla, chocolate, crema, cereza },
    ...{ bolas: de('Bola de helado'), quitable: de('Cereza'), receta: receta.cuerpo.id as string },
  };
}

type Split = Awaited<ReturnType<typeof splitConSabores>>;

const bolas = (split: Split, porArticulo: [string, string][], sinCereza = '1') => [
  { renglonId: split.bolas, articulos: porArticulo.map(([articuloId, veces]) => ({ articuloId, veces })) },
  { renglonId: split.quitable, sin: sinCereza },
];

const vender = (split: Split, opciones: unknown, cambios: Record<string, unknown> = {}) =>
  e.vendedor.post(
    VENTAS,
    ventaDe(e, {
      lineas: [{ productoId: split.productoId, cantidad: '1', opciones }],
      pagos: [{ medioId: e.medios.efectivo, monto: '35.00' }],
      ...cambios,
    }),
  );

describe('vender eligiendo los sabores', () => {
  it('el mostrador dice qué preguntar, sin cantidades ni costos', async () => {
    const split = await splitConSabores();

    const catalogo = await e.vendedor.get(`/api/${P}/mostrador`);

    const suyas = catalogo.cuerpo.opciones.find((o: { productoId: string }) => o.productoId === split.productoId);
    expect(suyas.renglones).toMatchObject([
      { renglonId: split.bolas, nombre: 'Bola de helado', veces: 3, seElige: true, sePuedeQuitar: false },
      { renglonId: split.quitable, nombre: 'Cereza', veces: 1, seElige: false, sePuedeQuitar: true },
    ]);
    expect(suyas.renglones[0].articulos).toHaveLength(3);
    expect(JSON.stringify(suyas)).not.toMatch(/cantidad|costo|merma/i);
  });

  it('dos de fresa, una de vainilla y sin cereza cuestan 21.83 y la cereza no sale', async () => {
    const split = await splitConSabores();

    const venta = await vender(
      split,
      bolas(split, [
        [split.fresa, '2'],
        [split.vainilla, '1'],
      ]),
    );

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect((await lineasDe(venta.cuerpo.id))[0]).toMatchObject({ estado: 'hecha', costo: '21.83' });
    const salieron = [split.banano, split.fresa, split.vainilla, split.chocolate, split.crema, split.cereza];
    expect(await existencias(salieron)).toEqual([9, 9.5833, 9.7917, 10, 9.9375, 10]);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });

  it('rechaza la elección incompleta y el artículo que la receta no permite, sin vender nada', async () => {
    const split = await splitConSabores();

    const incompleta = await vender(split, bolas(split, [[split.fresa, '2']]));
    const sinPreguntar = await vender(split, undefined);
    const ajeno = await vender(split, bolas(split, [[split.banano, '3']]));

    expect(incompleta.cuerpo.error.codigo).toBe('eleccion_incompleta');
    expect(sinPreguntar.cuerpo.error.codigo).toBe('eleccion_incompleta');
    expect(ajeno.cuerpo.error.codigo).toBe('eleccion_no_permitida');
    expect(await existencias([split.banano, split.fresa])).toEqual([10, 10]);
  });

  it('con la misma clave, repetir es la misma venta y cambiar de sabor no', async () => {
    const split = await splitConSabores();
    const clave = { claveDeIdempotencia: randomUUID() };
    const deFresa = bolas(split, [[split.fresa, '3']], '0');

    const primera = await vender(split, deFresa, clave);
    const repetida = await vender(split, deFresa, clave);
    const otra = await vender(split, bolas(split, [[split.chocolate, '3']], '0'), clave);

    expect(repetida.cuerpo.id).toBe(primera.cuerpo.id);
    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(await existencias([split.fresa, split.chocolate])).toEqual([9.375, 10]);
  });

  it('en un combo se elige por cada producto que lleva', async () => {
    const split = await splitConSabores();
    const combo = await crearProducto(e, {
      ...{ tipo: 'combo', precio: '35.00' },
      componentes: [{ productoId: split.productoId, cantidad: '1' }],
    });
    const opciones = bolas(split, [[split.chocolate, '3']], '0').map((o) => ({ ...o, productoId: split.productoId }));

    const venta = await e.vendedor.post(
      VENTAS,
      ventaDe(e, {
        lineas: [{ productoId: combo, cantidad: '1', opciones }],
        pagos: [{ medioId: e.medios.efectivo, monto: '35.00' }],
      }),
    );

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect(await existencias([split.fresa, split.chocolate])).toEqual([10, 9.375]);
  });

  it('un pedido recuerda lo elegido y lo entrega así', async () => {
    const split = await splitConSabores();
    const { clienteId } = await registrarCliente(e.cuenta, 'Pide split');
    const elegido = bolas(split, [[split.chocolate, '3']], '0');

    const pedido = await vender(split, elegido, {
      ...{ clienteId, entrega: 'pendiente', motivoDeControl: 'pedido_sin_entrega', pagos: [] },
    });
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    expect(await existencias([split.chocolate])).toEqual([10]);
    const entrega = await e.cuenta.propietario.post(`${VENTAS}/${pedido.cuerpo.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '35.00' }],
    });

    expect(entrega.estado, JSON.stringify(entrega.cuerpo)).toBe(200);
    expect(await existencias([split.fresa, split.chocolate, split.cereza])).toEqual([10, 9.375, 9]);
  });
});

describe('lo que está inactivo en Inventarios', () => {
  const inactivar = (id: string) =>
    comoPropietario('update inventarios.articulos set activo = false where id = $1', [id]);

  it('no se ofrece como sabor, y lo quitado no impide vender', async () => {
    const split = await splitConSabores();
    await inactivar(split.chocolate);
    await inactivar(split.cereza);

    const catalogo = await e.vendedor.get(`/api/${P}/mostrador`);
    const venta = await vender(split, bolas(split, [[split.fresa, '3']]));

    const suyas = catalogo.cuerpo.opciones.find((o: { productoId: string }) => o.productoId === split.productoId);
    const sabores = suyas.renglones[0].articulos.map((a: { articuloId: string }) => a.articuloId);
    expect(sabores.sort()).toEqual([split.fresa, split.vainilla].sort());
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect(await existencias([split.fresa, split.cereza])).toEqual([9.375, 10]);
  });
});

describe('usar otro ingrediente en lo que está por descargar', () => {
  it('cambia el que falta por otro de la receta y descarga', async () => {
    const split = await splitConSabores({ sinVainilla: true });
    const venta = await vender(
      split,
      bolas(split, [
        [split.fresa, '2'],
        [split.vainilla, '1'],
      ]),
    );
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    const bandeja = (await e.cuenta.propietario.get(`${BANDEJA}?estado=pendiente`)).cuerpo.lineas;
    const pendiente = bandeja.find((l: { ventaId: string }) => l.ventaId === venta.cuerpo.id);
    const falta = pendiente.ingredientes.find((i: { articuloId: string }) => i.articuloId === split.vainilla);
    expect(falta.alternativas.map((a: { articuloId: string }) => a.articuloId).sort()).toEqual(
      [split.fresa, split.chocolate].sort(),
    );
    const cambiar = (a: string) =>
      e.cuenta.propietario.post(`${BANDEJA}/${pendiente.lineaId}/ingrediente`, {
        ...{ renglonId: falta.renglonId, de: split.vainilla, a },
      });

    const ajeno = await cambiar(split.crema);
    const cambiado = await cambiar(split.fresa);
    const hecha = await e.cuenta.propietario.post(BANDEJA, { lineas: [{ lineaId: pendiente.lineaId }] });

    expect(ajeno.cuerpo.error.codigo).toBe('eleccion_no_permitida');
    expect(cambiado.estado, JSON.stringify(cambiado.cuerpo)).toBe(200);
    expect(hecha.cuerpo, JSON.stringify(hecha.cuerpo)).toMatchObject([{ descargada: true }]);
    // Las tres bolas de fresa: 9 oz netas ÷ 0.90 = 10 oz.
    expect(await existencias([split.fresa, split.vainilla, split.cereza])).toEqual([9.375, 0, 10]);
  });
});
