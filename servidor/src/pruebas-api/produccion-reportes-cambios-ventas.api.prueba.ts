/** PRO-6: el estado de costo cuando el costo cambia después de vender. Las pruebas van en orden. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, diasDelEjercicio, haceDias } from './soporte/escenario-de-documentos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { anotar, lote, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import type { Mermelada } from './soporte/escenario-de-mermelada.js';
import { comprar as comprarConFactura, costoAdicional } from './soporte/escenario-de-notas.js';
import {
  articulo,
  comprar,
  crearReceta,
  publicarReceta,
  renglon,
  type EscenarioDeProduccion,
} from './soporte/escenario-de-produccion.js';
import {
  prepararComprasConFactura,
  prepararReporteConVentas,
  venderConFecha,
} from './soporte/escenario-de-reporte-con-ventas.js';
import { platillo, venderEnEfectivo, type EscenarioConReceta } from './soporte/escenario-de-venta-con-receta.js';

const entorno = usarEntornoApi();
let e: EscenarioConReceta;
let produccion: EscenarioDeProduccion;
let m: Mermelada;

beforeAll(async () => {
  ({ e, produccion, m } = await prepararReporteConVentas(entorno, 'Cambios', ['bancos', 'cuentas-por-pagar']));
});

async function cifras(cliente = e.cuenta.propietario) {
  const respuesta = await cliente.get(`/api/produccion/reportes/estado-de-costo?desde=2026-01-01&hasta=${HOY}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const filas = [...respuesta.cuerpo.filas, ...respuesta.cuerpo.secciones[0].filas] as Record<string, string>[];
  return Object.fromEntries(filas.map((f) => [f.concepto, f.monto])) as Record<string, string>;
}

const cambioEntre = (antes: Record<string, string>, despues: Record<string, string>) => (concepto: string) =>
  (Number(despues[concepto] ?? 0) - Number(antes[concepto] ?? 0)).toFixed(2);

const ponerAlDia = async () =>
  expect((await e.cuenta.propietario.post('/api/produccion/costos/poner-al-dia')).estado).toBe(200);

/** Salsa «producto en proceso»: 100 lb hechas por lote con las 100 lb de tomate que ya hay en la bodega. */
async function salsaPorLote(tomate: string, fecha: string) {
  const { libra } = produccion.unidades;
  const salsa = await articulo(produccion, libra, { manejaLotes: true, tipoDeInventario: 'producto_en_proceso' });
  const receta = await crearReceta(e.cuenta.propietario, {
    ...{ articuloId: salsa, nombre: `Salsa ${salsa}`, unidadId: libra, rendimiento: '100' },
    renglones: [renglon({ articuloId: tomate, cantidad: '100', unidadId: libra }, 'Tomate')],
  });
  expect(receta.estado, JSON.stringify(receta.cuerpo)).toBe(201);
  expect((await publicarReceta(e.cuenta.propietario, receta.cuerpo.id)).estado).toBe(200);
  const version = (await e.cuenta.propietario.get(`/api/produccion/recetas/${receta.cuerpo.id}`)).cuerpo.versiones[0];
  const consumos = [{ renglonId: version.renglones[0].id, articuloId: tomate, usada: '100' }];
  const cambios = { recetaId: receta.cuerpo.id, cantidadProducida: '100', consumos, fecha };
  await anotar(e.cuenta.propietario, lote(produccion, m, { ...cambios, manoDeObra: '0', gastosIndirectos: '0' }));
  return salsa;
}

const taco = (salsa: string) =>
  platillo(e, '25.00', [{ nombre: 'Salsa', articuloId: salsa, cantidad: '6', unidadId: e.unidades.libra }]);

describe('cambios de costo después de vender', () => {
  it('caso B: 40.00 más de producción; lo de los 30 frascos vendidos entra en el costo de lo vendido', async () => {
    await comprar(produccion, { articuloId: m.fresa, cantidad: '200', costoTotal: '1800.00' });
    await ponerAlDia();

    const despues = await cifras();

    expect(despues).toMatchObject({
      'Cambios de costo puestos al día': '40.00',
      'Costo total de producción': '1401.83',
      'Menos: producto terminado al terminar': '957.55',
      'Costo de lo vendido': '444.28',
    });
    expect(despues).not.toHaveProperty(['Menos: otras salidas, netas (pérdidas, donaciones, compras y ajustes)']);
  });

  it('lo hecho por lote «en proceso» que se vende en un platillo no desaparece del costo', async () => {
    const tomate = await articulo(produccion, produccion.unidades.libra);
    await comprar(produccion, { articuloId: tomate, cantidad: '100', costoTotal: '100.00' });
    const { productoId } = await taco(await salsaPorLote(tomate, HOY));
    const antes = await cifras();

    expect((await venderEnEfectivo(e, [{ productoId, precio: 25 }])).estado).toBe(201);
    const despues = await cifras();

    // Lo vendido sale del «en proceso» al terminar: suma a la producción del período y a lo vendido.
    expect(cambioEntre(antes, despues)('Costo total de producción')).toBe('6.00');
    expect(cambioEntre(antes, despues)('Costo de lo vendido')).toBe('6.00');
    expect(despues).not.toHaveProperty(['Menos: otras salidas de lo que estaba en proceso']);
  });

  it('un flete que llega después de vender entra en el costo de lo vendido, también el de lo «en proceso»', async () => {
    const compras = await prepararComprasConFactura(e);
    const { libra } = produccion.unidades;
    const [harina, tomate] = [await articulo(produccion, libra), await articulo(produccion, libra)];
    const dias = diasDelEjercicio(2);
    const deHarina = await comprarConFactura(compras, harina, { cantidad: '10', costo: 100, dias });
    const deTomate = await comprarConFactura(compras, tomate, { cantidad: '100', costo: 100, dias });
    const pan = await platillo(e, '20.00', [{ nombre: 'Harina', articuloId: harina, cantidad: '2', unidadId: libra }]);
    const conSalsa = await taco(await salsaPorLote(tomate, haceDias(dias)));
    const ayer = haceDias(diasDelEjercicio(1));
    await venderConFecha(e, pan.productoId, { precio: 20, fecha: ayer });
    await venderConFecha(e, conSalsa.productoId, { precio: 25, fecha: ayer });
    const antes = await cifras();

    for (const { entradaId } of [deHarina, deTomate]) {
      const flete = await costoAdicional(compras, { entradaIds: [entradaId], monto: '50.00', dias: 0 });
      expect(flete.estado, JSON.stringify(flete.cuerpo)).toBe(201);
    }
    await ponerAlDia();
    const cambio = cambioEntre(antes, await cifras());

    // 2 de las 10 lb de harina (10.00) y 6 de las 100 lb de salsa (3.00).
    expect(cambio('Más: ingredientes de lo hecho al vender')).toBe('10.00');
    expect(cambio('Cambios de costo puestos al día')).toBe('50.00');
    expect(cambio('Costo de lo vendido')).toBe('13.00');
  });

  it('quien solo ve otra bodega no recibe ningún monto de los cambios ya puestos al día', async () => {
    const permisos = ['produccion.reportes.ver', 'produccion.costos.ver'];
    const bodegaIds = [await crearBodega(e.cuenta.propietario)];
    const deOtra = await usuarioConBodegas(entorno, produccion, { nombres: 'Sara', permisos, bodegaIds });

    const suyas = await cifras(deOtra);

    expect(Object.entries(suyas).filter(([, monto]) => monto !== '0.00')).toEqual([]);
  });
});
