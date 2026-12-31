/** PRO-4b: anular y devolver lo hecho al momento (`PRODUCCION.md` §8.3, caso H de §14). */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  bananaSplit,
  existencias,
  insumo,
  platillo,
  prepararVentaConReceta,
  venderEnEfectivo,
  type EscenarioConReceta,
} from './soporte/escenario-de-venta-con-receta.js';
import { anular, crearProducto, darPermiso } from './ventas-con-descarga.soporte.js';
import {
  anularDevolucion,
  devolucionesDe,
  devolver,
  pedidoDeDevolucion,
  permitirDevolver,
} from './ventas-con-devolucion.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConReceta;

beforeAll(async () => {
  e = await prepararVentaConReceta(entorno, 'DevolverRecetas');
  await permitirDevolver(e);
  await darPermiso(e, e.encargadoId, 'inventarios.ajustes.aprobar');
  await comoPropietario('update cuentas_por_cobrar.turnos set responsable_id = $1 where id = $2', [
    e.vendedorId,
    e.turnoId,
  ]);
});

/** El caso H: licuados a Q15, cada uno un banano (Q1.00) y media libra de leche (Q3.00). */
async function venderDosLicuados() {
  const { unidad, libra } = e.unidades;
  const banano = await insumo(e, { cantidad: '10', costoTotal: '10.00', unidadBaseId: unidad });
  const leche = await insumo(e, { cantidad: '10', costoTotal: '60.00' });
  const licuado = await platillo(e, '15.00', [
    { nombre: 'Banano', articuloId: banano, cantidad: '1', unidadId: unidad },
    { nombre: 'Leche', articuloId: leche, cantidad: '0.5', unidadId: libra },
  ]);
  const venta = await venderEnEfectivo(e, [{ productoId: licuado.productoId, cantidad: '2', precio: 15 }]);
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  const ventaId = venta.cuerpo.id as string;
  const lineaId = venta.cuerpo.lineas[0].id as string;
  return { banano, leche, licuado, venta: venta.cuerpo, ventaId, lineaId };
}

const pedido = (lineaId: string, destinoDeReceta?: string, cantidad = '1') =>
  pedidoDeDevolucion([{ lineaId, cantidad, ...(destinoDeReceta && { destinoDeReceta }) }], {
    medioId: e.medios.efectivo,
    recibidoPor: 'Juan Pérez',
  });

/** Lo que las devoluciones de la venta regresaron al kardex. */
const costoRegresado = async (ventaId: string) => {
  const [fila] = await comoPropietario<{ costo: string | null }>(
    `select sum(i.costo_al_registrar)::text as costo from cuentas_por_cobrar.insumos_devueltos i
      where i.venta_id = $1`,
    [ventaId],
  );
  return fila!.costo;
};

const ajustesDe = (articuloId: string) =>
  comoPropietario<{ origen: string; estado: string; cantidad: string }>(
    `select a.origen, a.estado, l.cantidad::text as cantidad from inventarios.ajustes a
       join inventarios.lineas_de_ajuste l on l.ajuste_id = a.id where l.articulo_id = $1`,
    [articuloId],
  );

const costoDeLasVentas = async () => {
  const ruta = `/api/${P}/reportes/ventas-por-producto?desde=${HOY}&hasta=${HOY}`;
  const { cuerpo } = await e.cuenta.propietario.get(ruta);
  const filas = cuerpo.secciones[0].filas as { costo: string | null }[];
  return filas.reduce((suma, fila) => suma + Number(fila.costo ?? 0), 0);
};

const preparadosDe = async (recetaId: string) =>
  (await e.cuenta.propietario.get(`/api/produccion/recetas/${recetaId}/preparados`)).cuerpo.esteMes;

describe('devolver algo hecho al momento', () => {
  it('hay que decir qué pasó, y los datos no piden lotes', async () => {
    const { ventaId, lineaId } = await venderDosLicuados();

    const datos = await e.vendedor.get(`${VENTAS}/${ventaId}/devolucion`);
    const sinDecir = await e.vendedor.post(devolucionesDe(ventaId), pedido(lineaId));

    expect(datos.cuerpo.lineas, JSON.stringify(datos.cuerpo)).toMatchObject([{ seHaceAlVender: true, salidas: [] }]);
    expect(sinDecir.cuerpo.error?.codigo, JSON.stringify(sinDecir.cuerpo)).toBe('falta_destino_de_receta');
  });

  it('no se había preparado: los ingredientes regresan y salen del costo de ventas', async () => {
    const { banano, leche, licuado, ventaId, lineaId } = await venderDosLicuados();
    const antes = await costoDeLasVentas();

    expect(await preparadosDe(licuado.recetaId)).toEqual({ cantidad: '2.0000', costo: '8.00', costoPorUnidad: '4.00' });
    const devuelta = await devolver(e, ventaId, pedido(lineaId, 'no_preparado'));
    // La tarjeta de la receta resta lo que volvió, como los reportes.
    expect(await preparadosDe(licuado.recetaId)).toEqual({ cantidad: '1.0000', costo: '4.00', costoPorUnidad: '4.00' });

    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    expect(await existencias([banano, leche])).toEqual([9, 9.5]);
    expect(await costoRegresado(ventaId)).toBe('4.00');
    expect(antes - (await costoDeLasVentas())).toBeCloseTo(4);
    expect(await ajustesDe(banano)).toEqual([]);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });

  it('se preparó y se perdió: regresan, salen como faltante, y al anular todo vuelve a como estaba', async () => {
    const { banano, leche, ventaId, lineaId } = await venderDosLicuados();

    const devuelta = await devolver(e, ventaId, pedido(lineaId, 'perdido'));

    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    expect(devuelta.cuerpo.avisos).toEqual(expect.arrayContaining([expect.stringContaining('Lo perdido')]));
    expect(await existencias([banano, leche])).toEqual([8, 9]);
    expect(await ajustesDe(banano)).toEqual([{ origen: 'venta_anulada', estado: 'aprobado', cantidad: '-1.0000' }]);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);

    const anulada = await anularDevolucion(e, devuelta.cuerpo);

    expect(anulada.cuerpo, JSON.stringify(anulada.cuerpo)).toMatchObject({ estado: 'anulada' });
    expect(await existencias([banano, leche])).toEqual([8, 9]);
    expect(await ajustesDe(banano)).toMatchObject([{ estado: 'anulado' }]);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });

  it('el cliente lo consumió: vuelve el dinero y el inventario no se toca', async () => {
    const { banano, leche, ventaId, lineaId } = await venderDosLicuados();

    const devuelta = await devolver(e, ventaId, pedido(lineaId, 'consumido'));

    expect(devuelta.cuerpo, JSON.stringify(devuelta.cuerpo)).toMatchObject({
      total: '15.00',
      lineas: [{ destinoDeReceta: 'consumido' }],
    });
    expect(await existencias([banano, leche])).toEqual([8, 9]);
    expect(await costoRegresado(ventaId)).toBeNull();
  });

  it('en dos partes no deja residuos, y lo consumido no cuenta para lo que regresa', async () => {
    const split = await bananaSplit(e);
    const ingredientes = [split.banano, split.fresa, split.vainilla, split.crema];
    const venta = await venderEnEfectivo(e, [{ productoId: split.productoId, cantidad: '3', precio: 35 }]);
    const ventaId = venta.cuerpo.id as string;
    const lineaId = venta.cuerpo.lineas[0].id as string;

    for (const cantidad of ['1', '2']) {
      const devuelta = await devolver(e, ventaId, pedido(lineaId, 'no_preparado', cantidad));
      expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    }

    expect(await existencias(ingredientes)).toEqual([10, 10, 10, 10]);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});

describe('devolver un combo', () => {
  it('lo que iba dentro también se resta de lo hecho en el reporte de costo y margen', async () => {
    const { licuado } = await venderDosLicuados();
    const combo = await crearProducto(e, {
      ...{ tipo: 'combo', precio: '15.00' },
      componentes: [{ productoId: licuado.productoId, cantidad: '1' }],
    });
    const venta = await venderEnEfectivo(e, [{ productoId: combo, cantidad: '2', precio: 15 }]);
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    const ventaId = venta.cuerpo.id as string;
    const lineas = await comoPropietario<{ id: string; componente: boolean }>(
      `select id, linea_de_combo_id is not null as componente from cuentas_por_cobrar.lineas_de_venta
        where venta_id = $1 order by orden`,
      [ventaId],
    );
    const deCombos = async () => {
      const ruta = `/api/produccion/reportes/costo-y-margen?desde=${HOY}&hasta=${HOY}`;
      const { cuerpo } = await e.cuenta.propietario.get(ruta);
      const filas = cuerpo.filas as { seHace: string; hecho: string; costo: string }[];
      return filas.reduce((suma, fila) => suma + Number(fila.hecho), 0);
    };
    const antes = await deCombos();

    const devuelta = await devolver(
      e,
      ventaId,
      pedidoDeDevolucion(
        [
          { lineaId: lineas.find((l) => !l.componente)!.id, cantidad: '1' },
          { lineaId: lineas.find((l) => l.componente)!.id, cantidad: '1', destinoDeReceta: 'no_preparado' },
        ],
        { medioId: e.medios.efectivo, recibidoPor: 'Juan Pérez' },
      ),
    );

    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    expect(antes - (await deCombos())).toBeCloseTo(1);
  });
});

describe('anular la venta de algo hecho al momento', () => {
  it('si no volvió, cada ingrediente puede perderse por su causa', async () => {
    const { banano, leche, venta } = await venderDosLicuados();

    const anulada = await anular(e, venta, {
      mercaderia: {
        volvio: false,
        causa: 'merma',
        causasPorArticulo: [{ articuloId: leche, causa: 'perecedero_o_vencimiento' }],
      },
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await existencias([banano, leche])).toEqual([8, 9]);
    const causas = await comoPropietario<{ articuloId: string; causa: string }>(
      `select l.articulo_id as "articuloId", l.causa from inventarios.lineas_de_ajuste l
        where l.articulo_id = any($1) order by l.causa`,
      [[banano, leche]],
    );
    expect(causas).toEqual([
      { articuloId: leche, causa: 'perecedero_o_vencimiento' },
      { articuloId: banano, causa: 'sin_causa_exceptuada' },
    ]);
  });

  it('al devolver dice qué llevó lo hecho al momento', async () => {
    const { ventaId } = await venderDosLicuados();

    const { cuerpo } = await e.vendedor.get(`${VENTAS}/${ventaId}/devolucion`);

    expect(cuerpo.lineas[0].seHaceAlVender).toBe(true);
    expect((cuerpo.lineas[0].ingredientes as { nombre: string }[]).map((i) => i.nombre)).toEqual(['Banano', 'Leche']);
  });
});
