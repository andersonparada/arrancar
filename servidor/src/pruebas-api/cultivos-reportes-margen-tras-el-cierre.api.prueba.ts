/**
 * CU-10 (respuesta del 2026-12-21, sexta revisión): la diferencia del cierre que toca a lo ya vendido entra al margen,
 * en la fecha del ajuste y repartida salida por salida. CU-CT-c: el deterioro de lo ya vendido también.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import {
  aResultadosDelCierre,
  armarEscenarioDeMargen,
  cerrar,
  consumir,
  cosechar,
  filaDe,
  gastar,
  nuevoCaso,
  otroCiclo,
  reabrir,
  rentabilidad,
  vender,
  type CasoDeMargen,
  type EscenarioDeMargen,
} from './soporte/escenario-de-margen-tras-cierre.js';
import { trasladar } from './soporte/escenario-de-traslados.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeMargen;

beforeAll(async () => {
  x = await armarEscenarioDeMargen(entorno, 'Margen tras el cierre');
});

/** Ciclo con Q1,000 cargados antes de la cosecha de 100; devuelve el lote. */
async function cosechado(costo = '1000') {
  const caso = await nuevoCaso(x);
  await gastar(x, caso, { monto: costo });
  const [loteId] = await cosechar(x, caso);
  return { caso, lote: { articuloId: caso.articulos[0]!, loteId: loteId! } };
}

/** Sube el costo real en `extra` después de la cosecha y cierra. */
async function subirYCerrar(caso: CasoDeMargen, extra = '500', fecha?: string) {
  await gastar(x, caso, { monto: extra, fecha: '2026-09-20' });
  return cerrar(x, caso, fecha);
}

describe('venta total antes del cierre', () => {
  it('con costo real mayor, el ajuste baja el margen: 2,000 − 1,000 − 500 = 500', async () => {
    const { caso, lote } = await cosechado();
    await vender(x, { ...lote, cantidad: '100', ingreso: '2000.00' });
    expect(await filaDe(x, caso)).toMatchObject({ margen: '1000.00', marca: 'Costo provisional' });

    await subirYCerrar(caso);

    expect(await filaDe(x, caso)).toMatchObject({
      ...{ ingresos: '2000.00', costoVendido: '1000.00', ajusteVendido: '500.00', margen: '500.00' },
      ...{ ajusteOtras: '0.00', marca: '' },
    });
    const notas = (await rentabilidad(x)).notas.join(' ');
    expect(notas).toContain('se reparte salida por salida, con el mismo cálculo de Inventarios');
    expect(notas).toContain('El margen resta el deterioro de lo ya vendido.');
  });

  it('con costo real menor, la rebaja va en negativo y sube el margen: 1,200', async () => {
    const caso = await nuevoCaso(x);
    await gastar(x, caso, { monto: '800' });
    const sobra = await gastar(x, caso, { monto: '200', fecha: '2026-06-10' });
    const [loteId] = await cosechar(x, caso);
    await vender(x, { articuloId: caso.articulos[0]!, loteId: loteId!, cantidad: '100', ingreso: '2000.00' });
    await x.propietario.post(`/api/cultivos/aplicaciones/${sobra}/anular`, { motivo: 'Era de otro ciclo' });

    await cerrar(x, caso);

    expect(await filaDe(x, caso)).toMatchObject({ ajusteVendido: '-200.00', margen: '1200.00' });
  });
});

describe('venta parcial y otras salidas', () => {
  it('vendido el 40 % en 800: ajuste 200, margen 200 y lo demás sigue en existencia', async () => {
    const { caso, lote } = await cosechado();
    await vender(x, { ...lote, cantidad: '40', ingreso: '800.00' });

    await subirYCerrar(caso);

    expect(await filaDe(x, caso)).toMatchObject({
      ...{ ajusteVendido: '200.00', ajusteOtras: '0.00', margen: '200.00' },
    });
  });

  it('maíz 60 vendidos, 20 consumidos y 20 en bodega: 300 al margen y 100 a otras salidas; cuadra', async () => {
    const { caso, lote } = await cosechado();
    await vender(x, { ...lote, cantidad: '60', ingreso: '1200.00' });
    await consumir(x, { ...lote, cantidad: '20' });

    await subirYCerrar(caso);

    const fila = await filaDe(x, caso);
    expect(fila).toMatchObject({ ajusteVendido: '300.00', ajusteOtras: '100.00' });
    expect(Number(fila.ajusteVendido) + Number(fila.ajusteOtras)).toBe(await aResultadosDelCierre(caso));
  });

  it('un traslado entre bodegas antes del cierre no cambia la parte de ventas', async () => {
    const { caso, lote } = await cosechado();
    await vender(x, { ...lote, cantidad: '40', ingreso: '800.00' });
    const otra = await crearBodega(x.propietario);
    const movido = await trasladar(x.propietario, {
      ...{ origen: x.bodegaId, destino: otra, fecha: '2026-10-20' },
      renglones: [{ ...lote, cantidad: '50' }],
    });
    expect(movido.estado, JSON.stringify(movido.cuerpo)).toBe(201);

    await subirYCerrar(caso);

    expect(await filaDe(x, caso)).toMatchObject({ ajusteVendido: '200.00', ajusteOtras: '0.00' });
  });

  it('dos lotes del mismo artículo: al que vendió 10 le tocan 25 y el que no tiene ventas no carga margen', async () => {
    const { caso: a, lote } = await cosechado();
    const b = await otroCiclo(x, a);
    await gastar(x, b, { monto: '1000' });
    const [loteB] = await cosechar(x, b);
    await vender(x, { ...lote, cantidad: '10', ingreso: '200.00' });
    await consumir(x, { articuloId: lote.articuloId, loteId: loteB!, cantidad: '90' });

    await subirYCerrar(a);
    await subirYCerrar(b, '500');

    expect(await filaDe(x, a)).toMatchObject({ ajusteVendido: '25.00', ajusteOtras: '225.00' });
    const sinVentas = await filaDe(x, b);
    expect(sinVentas).toMatchObject({ ingresos: '0.00', ajusteVendido: '0.00', margen: '0.00' });
    expect(Number(sinVentas.ajusteOtras)).toBe(await aResultadosDelCierre(b));
  });

  it('sin ninguna salida no hay división entre cero: las dos columnas en cero', async () => {
    const { caso } = await cosechado();

    await subirYCerrar(caso);

    expect(await filaDe(x, caso)).toMatchObject({ ajusteVendido: '0.00', ajusteOtras: '0.00', margen: '0.00' });
  });

  it('en la milpa con dos productos cada lote lleva su propio ajuste', async () => {
    const caso = await nuevoCaso(x, [
      { papel: 'principal', precio: '100.00' },
      { papel: 'coproducto', precio: '100.00' },
    ]);
    await gastar(x, caso, { monto: '1000' });
    const [grano, silo] = await cosechar(x, caso);
    await vender(x, { articuloId: caso.articulos[0]!, loteId: grano!, cantidad: '100', ingreso: '900.00' });
    await vender(x, { articuloId: caso.articulos[1]!, loteId: silo!, cantidad: '40', ingreso: '900.00' });

    await subirYCerrar(caso);

    expect(await filaDe(x, caso)).toMatchObject({ ajusteVendido: '350.00', costoVendido: '700.00' });
  });
});

describe('el orden del kardex, las devoluciones y las anulaciones', () => {
  it('una venta del día del cierre y otra posterior ya llevan el costo final: el ajuste no se duplica', async () => {
    const { caso, lote } = await cosechado();
    await vender(x, { ...lote, cantidad: '40', ingreso: '800.00' });
    await subirYCerrar(caso);
    await vender(x, { ...lote, cantidad: '30', ingreso: '600.00', fecha: '2026-11-30' });
    await vender(x, { ...lote, cantidad: '30', ingreso: '600.00', fecha: '2026-12-05' });

    expect(await filaDe(x, caso)).toMatchObject({
      ...{ costoVendido: '1300.00', ajusteVendido: '200.00', margen: '500.00' },
    });
  });

  it('la devolución anterior al ajuste reduce la parte de ventas; la posterior no lo revierte', async () => {
    const { caso, lote } = await cosechado();
    const venta = await vender(x, { ...lote, cantidad: '40', ingreso: '800.00' });
    const devolver = (cantidad: string, fecha: string) =>
      mediador.enviar(x.operador, 'inventarios.registrar_devolucion_de_venta', {
        origen: { modulo: 'cuentas-por-cobrar', documentoId: crypto.randomUUID() },
        fecha,
        renglones: [{ movimientoDeSalidaId: venta.movimientoId, cantidad }],
      });
    await devolver('10', '2026-10-20');

    await subirYCerrar(caso);

    const antes = await filaDe(x, caso);
    expect(antes).toMatchObject({ ajusteVendido: '150.00', ajusteOtras: '50.00' });
    await devolver('10', '2026-12-05');
    expect(await filaDe(x, caso)).toMatchObject({ ajusteVendido: '150.00', ajusteOtras: '50.00' });
  });

  it('una venta anulada después del cierre deja de contar', async () => {
    const { caso, lote } = await cosechado();
    const venta = await vender(x, { ...lote, cantidad: '40', ingreso: '800.00' });
    await subirYCerrar(caso);

    await mediador.enviar(x.operador, 'inventarios.anular_documento_de_origen', {
      origen: { modulo: 'cuentas-por-cobrar', documentoId: venta.ventaId },
      ...{ clase: 'salida_por_venta', motivo: 'Venta anulada' },
    });
    await comoPropietario(
      `update cuentas_por_cobrar.ventas set estado = 'anulada', anulado_en = now(), fecha_de_anulacion = fecha,
              anulado_por = creado_por, motivo_de_anulacion = 'Prueba' where id = $1`,
      [venta.ventaId],
    );

    expect(await filaDe(x, caso)).toMatchObject({ ingresos: '0.00', ajusteVendido: '0.00', margen: '0.00' });
  });

  it('reabrir vuelve a la cifra provisional con su marca; cerrar otra vez cuenta solo el cierre vigente', async () => {
    const { caso, lote } = await cosechado();
    await vender(x, { ...lote, cantidad: '100', ingreso: '2000.00' });
    await subirYCerrar(caso);

    await reabrir(x, caso);

    expect(await filaDe(x, caso)).toMatchObject({
      ...{ ajusteVendido: '0.00', margen: '1000.00', marca: 'Costo provisional' },
    });
    await cerrar(x, caso);
    expect(await filaDe(x, caso)).toMatchObject({ ajusteVendido: '500.00', margen: '500.00', marca: '' });
  });
});

describe('períodos', () => {
  it('la venta queda provisional en su período, el del cierre sale con ingresos 0 y ambos dan el margen real', async () => {
    const { caso, lote } = await cosechado();
    await vender(x, { ...lote, cantidad: '100', ingreso: '2000.00' });
    await subirYCerrar(caso);

    expect(await filaDe(x, caso, { hasta: '2026-10-31' })).toMatchObject({
      ...{ ajusteVendido: '0.00', margen: '1000.00', marca: 'Costo provisional' },
    });
    expect(await filaDe(x, caso, { desde: '2026-11-01' })).toMatchObject({
      ...{ ingresos: '0.00', ajusteVendido: '500.00', margen: '-500.00' },
      marca: 'Incluye la diferencia del cierre sobre ventas de períodos anteriores',
    });
    expect(await filaDe(x, caso)).toMatchObject({ margen: '500.00', marca: '' });
  });

  it('un cierre que solo deja deterioro también lleva la marca en el período siguiente a la venta', async () => {
    const caso = await nuevoCaso(x, [{ papel: 'principal', precio: '10.00' }]);
    await gastar(x, caso, { monto: '1000' });
    const [loteId] = await cosechar(x, caso);
    await vender(x, { articuloId: caso.articulos[0]!, loteId: loteId!, cantidad: '100', ingreso: '2000.00' });
    await subirYCerrar(caso);

    expect(await filaDe(x, caso, { desde: '2026-11-01' })).toMatchObject({
      ...{ ingresos: '0.00', ajusteVendido: '0.00', deterioroVendido: '500.00', margen: '-500.00' },
      marca: 'Incluye la diferencia del cierre sobre ventas de períodos anteriores',
    });
  });
});

describe('por parcela y valor neto', () => {
  it('tras el cierre la suma por parcela es el margen del ciclo, al centavo', async () => {
    const caso = await nuevoCaso(x, undefined, 3);
    await gastar(x, caso, { monto: '1000' });
    const [loteId] = await cosechar(x, caso);
    await vender(x, { articuloId: caso.articulos[0]!, loteId: loteId!, cantidad: '100', ingreso: '2000.00' });
    await subirYCerrar(caso, '100');

    const reportado = await rentabilidad(x);

    const fila = reportado.filas.find((f) => f.ciclo === caso.codigo)!;
    const parcelas = reportado.secciones.find((s) => s.clave === 'por-parcela')!;
    const propias = parcelas.filas.filter((f) => f.ciclo === caso.codigo && f.parcela !== 'Sin parcela');
    const suma = (clave: string) => propias.reduce((t, f) => t + Math.round(Number(f[clave]) * 100), 0) / 100;
    for (const clave of ['ingresos', 'costoVendido', 'ajusteVendido', 'margen'])
      expect(suma(clave), clave).toBe(Number(fila[clave]));
    expect(propias.map((f) => f.ajusteVendido).sort()).toEqual(['33.33', '33.33', '33.34']);
    expect(parcelas.notas.join(' ')).toContain('menos el ajuste del cierre sobre lo vendido');
  });

  it('el exceso sobre el valor neto realizable sale en deterioro, no en el ajuste', async () => {
    const caso = await nuevoCaso(x, [{ papel: 'principal', precio: '12.00' }]);
    await gastar(x, caso, { monto: '1000' });
    const [loteId] = await cosechar(x, caso);
    await vender(x, { articuloId: caso.articulos[0]!, loteId: loteId!, cantidad: '100', ingreso: '2000.00' });

    await subirYCerrar(caso);

    expect(await filaDe(x, caso)).toMatchObject({
      ajusteVendido: '200.00',
      deterioroVendido: '300.00',
      deterioroOtros: '0.00',
      margen: '500.00',
    });
  });

  it('vendida la mitad, su parte del deterioro resta el margen de la parcela y el resto va aparte', async () => {
    const caso = await nuevoCaso(x, [{ papel: 'principal', precio: '12.00' }]);
    await gastar(x, caso, { monto: '1000' });
    const [loteId] = await cosechar(x, caso);
    await vender(x, { articuloId: caso.articulos[0]!, loteId: loteId!, cantidad: '50', ingreso: '1000.00' });

    await subirYCerrar(caso);

    expect(await filaDe(x, caso)).toMatchObject({
      ...{ ajusteVendido: '100.00', deterioroVendido: '150.00', deterioroOtros: '150.00', margen: '250.00' },
    });
    const seccion = (await rentabilidad(x)).secciones!.find((s) => s.clave === 'por-parcela')!;
    const parcela = seccion.filas.find((f) => f.ciclo === caso.codigo);
    expect(parcela).toMatchObject({ deterioroVendido: '150.00', margen: '250.00' });
    const reporte = await rentabilidad(x);
    for (const notas of [reporte.notas, seccion.notas])
      expect(notas).toContain(
        'Deterioro es el costo que el precio de venta no alcanza a cubrir. No es producto dañado ni merma.',
      );
    expect(reporte.columnas).toContainEqual(expect.objectContaining({ titulo: 'Deterioro de lo no vendido' }));
  });
});
