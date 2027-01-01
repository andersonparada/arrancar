/**
 * Los reportes de Inventarios (INV-13, §13): kardex, existencias valuadas, rotación, consumos, vencimientos, ajustes,
 * cuadre, reporte semestral y detalle del Libro de inventarios, con sus permisos, sus montos y su Excel.
 */
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sumarDias } from '../modulos/core/calendario/dominio/fecha-iso.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import {
  cargarSaldoInicial,
  datosDeSaldoInicial,
  prepararSaldos,
} from './soporte/escenario-de-saldos-de-inventario.js';
import { fijarTransito, trasladar } from './soporte/escenario-de-traslados.js';
import {
  crearArticulo,
  crearBodega,
  entrada,
  prepararKardex,
  salida,
  type EscenarioDeKardex,
} from './soporte/escenario-de-kardex.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

const entorno = usarEntornoApi();
const REPORTES = '/api/inventarios/reportes';
let e: EscenarioDeKardex;
let suministro: string;

const propietario = () => e.cuenta.propietario;
const totales = (reporte: any) => reporte.filas.filter((f: any) => f.esTotal);

beforeAll(async () => {
  e = await prepararKardex(entorno, 'reportesinv');
  suministro = await crearArticulo(propietario(), e.referencias, { tipoDeInventario: 'suministros' });
  const hoy = hoyEnGuatemala();
  const conLote = await crearArticulo(propietario(), e.referencias, { manejaLotes: true, manejaVencimiento: true });
  const lote = (codigo: string, dias: number) =>
    propietario().post(`/api/inventarios/articulos/${conLote}/lotes`, {
      codigo,
      fechaDeVencimiento: sumarDias(hoy, dias),
    });
  const [pronto, lejano] = [(await lote('L-PRONTO', 10)).cuerpo.id, (await lote('L-LEJANO', 200)).cuerpo.id];
  const compra = (renglon: { articuloId: string; cantidad: string; costoTotal: string; loteId?: string }) =>
    entrada(propietario(), { bodegaId: e.bodegaId, fecha: '2025-11-05', renglones: [renglon] });
  await compra({ articuloId: e.articuloId, cantidad: '100', costoTotal: '200.00' });
  await compra({ articuloId: suministro, cantidad: '10', costoTotal: '50.00' });
  await compra({ articuloId: conLote, cantidad: '10', costoTotal: '20.00', loteId: pronto });
  await compra({ articuloId: conLote, cantidad: '10', costoTotal: '20.00', loteId: lejano });
  await salida(propietario(), e, {
    bodegaId: e.bodegaId,
    fecha: '2025-11-12',
    renglones: [{ articuloId: e.articuloId, cantidad: '30' }],
  });
  await fijarTransito(entorno, e, true);
  await trasladar(propietario(), {
    origen: e.bodegaId,
    destino: await crearBodega(propietario()),
    fecha: '2025-11-20',
    renglones: [{ articuloId: e.articuloId, cantidad: '5' }],
  });
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('reportes de un mes abierto', () => {
  it('el kardex por artículo trae sus movimientos con el saldo', async () => {
    const reporte = (await propietario().get(`${REPORTES}/kardex?articuloId=${e.articuloId}`)).cuerpo;

    expect(reporte.filas.map((f: any) => f.celdas.saldo)).toEqual(['100.0000', '70.0000', '70.0000']);
    expect(reporte.filas[1].celdas.salida).toBe('30.0000');
  });

  it('las existencias valuadas salen de los movimientos y suman todo el inventario', async () => {
    const respuesta = await propietario().get(`${REPORTES}/existencias-valuadas?corte=2025-11-30`);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.encabezado[1].valor).toContain('movimientos');
    expect(totales(respuesta.cuerpo).find((f: any) => f.grupo === null).celdas.valor).toBe('230.00');
  });

  it('lo que viaja entre bodegas sigue en el valor y se marca «En tránsito»', async () => {
    const reporte = (await propietario().get(`${REPORTES}/existencias-valuadas?corte=2025-11-30`)).cuerpo;
    const viajando = reporte.filas.filter((f: any) => f.celdas.enTransito === 'Sí');

    expect(viajando).toHaveLength(1);
    expect(viajando[0].celdas).toMatchObject({ cantidad: '5.0000', valor: '10.00' });
    expect(reporte.filas.find((f: any) => f.esTotal && f.grupo === null).celdas.valor).toBe('230.00');
  });

  it('la rotación calcula salidas, existencia media y días de inventario', async () => {
    const reporte = (await propietario().get(`${REPORTES}/rotacion?desde=2025-11-01&hasta=2025-11-30`)).cuerpo;

    const fila = reporte.filas.find((f: any) => f.celdas.salidas === '30.0000');
    expect(fila.celdas).toMatchObject({ existenciaMedia: '35.0000', rotacion: '0.86', diasDeInventario: 35 });
  });

  it('los consumos por destino suman el costo de la salida', async () => {
    const reporte = (await propietario().get(`${REPORTES}/consumos-por-destino?desde=2025-11-01&hasta=2025-11-30`))
      .cuerpo;

    expect(reporte.filas[0]).toMatchObject({ grupo: 'Gasto', celdas: { documentos: 1, renglones: 1, costo: '60.00' } });
  });

  it('los artículos por vencer traen solo lo que vence dentro de los días de aviso', async () => {
    const reporte = (await propietario().get(`${REPORTES}/articulos-por-vencer`)).cuerpo;
    const ampliado = (await propietario().get(`${REPORTES}/articulos-por-vencer?dias=365`)).cuerpo;

    expect(reporte.filas.map((f: any) => f.celdas.lote)).toEqual(['L-PRONTO']);
    expect(ampliado.filas).toHaveLength(2);
  });

  it('los ajustes y el cuadre salen vacíos cuando no hay nada que mostrar', async () => {
    const ajustes = await propietario().get(`${REPORTES}/ajustes-y-faltantes?desde=2025-11-01&hasta=2025-11-30`);
    const cuadre = await propietario().get(`${REPORTES}/cuadre-del-kardex`);

    expect(ajustes.cuerpo.filas).toEqual([]);
    expect(cuadre.cuerpo, JSON.stringify(cuadre.cuerpo)).toHaveProperty('filas', []);
    expect(cuadre.cuerpo.avisos).toEqual(['Todo cuadra: no hay diferencias.']);
  });

  it('el cuadre encuentra una caché desviada y avisa cuántas diferencias hay', async () => {
    const ajeno = (fila: string) =>
      comoPropietario(
        `update inventarios.existencias set cantidad = cantidad ${fila} where empresa_id = $1 and articulo_id = $2`,
        [e.cuenta.empresaId, suministro],
      );
    await ajeno('+ 3');
    const cuadre = (await propietario().get(`${REPORTES}/cuadre-del-kardex`)).cuerpo;
    await ajeno('- 3');

    expect(cuadre.filas.map((f: any) => f.grupo)).toEqual([
      'Existencias contra la suma de movimientos',
      'Existencias más tránsito contra el saldo',
    ]);
    expect(cuadre.filas[0].celdas).toMatchObject({ esperado: '10.0000', encontrado: '13.0000' });
    expect(cuadre.avisos).toEqual(['Hay 2 diferencias por revisar.']);
  });

  it('rechaza un período al revés y una fecha mal escrita', async () => {
    expect((await propietario().get(`${REPORTES}/rotacion?desde=2025-12-01&hasta=2025-11-30`)).estado).toBe(400);
    expect((await propietario().get(`${REPORTES}/existencias-valuadas?corte=ayer`)).estado).toBe(400);
  });
});

describe('reportes de cierres', () => {
  it('el semestral y el libro exigen el cierre de diciembre', async () => {
    const semestral = await propietario().get(`${REPORTES}/semestral?anio=2025&semestre=2`);
    const libro = await propietario().get(`${REPORTES}/libro-de-inventarios?anio=2025`);

    expect(semestral.cuerpo.error.codigo).toBe('semestre_sin_cerrar');
    expect(libro.cuerpo.error.codigo).toBe('anio_sin_cerrar');
  });

  it('con diciembre cerrado, las existencias salen del cierre y el semestral usa las clases de la SAT', async () => {
    expect((await cerrarMes(propietario(), '2025-11-01')).estado).toBe(200);
    expect((await cerrarMes(propietario(), '2025-12-01')).estado).toBe(200);
    await propietario().post('/api/inventarios/autorizaciones-del-libro', {
      numeroDeAutorizacion: 'LIB-2025',
      fechaDeAutorizacion: '2025-01-15',
      folioDesde: 1,
      folioHasta: 100,
    });

    const valuadas = (await propietario().get(`${REPORTES}/existencias-valuadas?corte=2025-12-31`)).cuerpo;
    const semestral = (await propietario().get(`${REPORTES}/semestral?anio=2025&semestre=2`)).cuerpo;
    const libro = (await propietario().get(`${REPORTES}/libro-de-inventarios?anio=2025`)).cuerpo;

    expect(valuadas.encabezado[1].valor).toContain('cierre de 2025-12');
    expect(semestral.filas.map((f: any) => f.grupo)).toContain('Sin clase de la SAT');
    expect(totales(semestral).map((f: any) => [f.grupo, f.celdas.valor])).toEqual([
      ['Bienes disponibles para la venta', '180.00'],
      ['Sin clase de la SAT', '50.00'],
    ]);
    expect(semestral.encabezado.at(-1).valor).toBe('LIB-2025, folios 1 al 100');
    expect(libro.firmas).toEqual(['Comerciante o representante legal', 'Contador']);
    expect(totales(libro).at(-1).celdas.valor).toBe('230.00');
  });

  it('el Excel lleva el mismo reporte y se baja con su permiso', async () => {
    const respuesta = await propietario().get(`${REPORTES}/semestral/exportar?anio=2025&semestre=2`);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(respuesta.cuerpo as unknown as ExcelJS.Buffer);
    const textos = libro.worksheets[0]!.getSheetValues().flat().map(String);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cabeceras['content-disposition']).toContain('semestral-');
    expect(textos).toContain('Reporte semestral de inventarios (SAT)');
    expect(textos).toContain('Bienes disponibles para la venta');
  });
});

describe('permisos de los reportes', () => {
  it('quien ve las bodegas asignadas no saca los reportes de toda la empresa y sin costos.ver no recibe montos', async () => {
    const lector = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Solo',
      apellidos: 'Reportes',
      permisos: ['inventarios.reportes.ver', 'inventarios.existencias.ver'],
    });

    const semestral = await lector.get(`${REPORTES}/semestral?anio=2025&semestre=2`);
    const cuadre = await lector.get(`${REPORTES}/cuadre-del-kardex`);
    const valuadas = await lector.get(`${REPORTES}/existencias-valuadas?corte=2025-12-31`);
    const exportar = await lector.get(`${REPORTES}/existencias-valuadas/exportar?corte=2025-12-31`);

    expect(semestral.cuerpo.error.codigo).toBe('reporte_sin_alcance_total');
    expect(cuadre.cuerpo.error.codigo).toBe('reporte_sin_alcance_total');
    expect(valuadas.cuerpo.columnas.map((c: any) => c.clave)).not.toContain('valor');
    expect(valuadas.cuerpo.avisos).toContain('Solo las bodegas asignadas.');
    expect(exportar.estado).toBe(403);
  });
});

describe('libro de inventarios con inicio el 1 de enero', () => {
  it('la apertura trae los saldos iniciales del 31 de diciembre anterior', async () => {
    const c = await prepararSaldos(entorno, 'libroenero', { inicio: '2025-01-01', metodo: 'peps' });
    const cliente = c.cuenta.propietario;
    await cargarSaldoInicial(cliente, datosDeSaldoInicial(c, '10', '75.00'));
    const cargaCerrada = await cliente.post(`/api/empresas/${c.cuenta.empresaId}/carga-inicial/cerrar`, {});
    expect(cargaCerrada.estado, JSON.stringify(cargaCerrada.cuerpo)).toBe(200);
    for (let mes = 1; mes <= 12; mes++) {
      const cierre = await cerrarMes(cliente, `2025-${String(mes).padStart(2, '0')}-01`);
      expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    }

    const libro = (await cliente.get(`${REPORTES}/libro-de-inventarios?anio=2025`)).cuerpo;

    expect(totales(libro)[0].celdas.valor).toBe('75.00');
    expect(libro.filas.some((f: any) => f.grupo === 'Apertura (saldos iniciales)')).toBe(true);
    expect(libro.avisos.join(' ')).not.toContain('apertura del año no tiene');
  });
});
