import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/compras.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { facturasDeOrdenes, FACTURAS } from './soporte/escenario-de-facturas-de-ordenes.js';
import { bien } from './soporte/escenario-de-ligas.js';
import {
  prepararRecepciones,
  registrarDocumento,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const REPORTES = '/api/compras/reportes';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
let sinPrecios: ClienteApi;
let soloReportes: ClienteApi;
let operador: Operador;
const {
  propietario,
  lineaDeBodega,
  lineaDeServicio,
  ordenEnviada,
  recibido,
  facturaDeBodega,
  facturaDeServicio,
  parte,
  cuerpoDe,
  ligar,
} = facturasDeOrdenes(() => e);

const VIEJA = '2020-01-15';
let atrasada: Record<string, any>;
let flete: Record<string, any>;

interface Reporte {
  columnas: { titulo: string }[];
  filas: (string | null)[][];
}

/** Las filas como objetos con el título de cada columna. */
const porTitulo = ({ columnas, filas }: Reporte) =>
  filas.map((fila) => Object.fromEntries(columnas.map(({ titulo }, i) => [titulo, fila[i]])));

async function reporte(clave: string, consulta = '', quien = propietario()) {
  const respuesta = await quien.get(`${REPORTES}/${clave}${consulta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return porTitulo(respuesta.cuerpo as unknown as Reporte);
}

beforeAll(async () => {
  e = await prepararRecepciones(entorno, 'ordenesreportes', ['compras', 'bancos', 'cuentas-por-pagar']);
  sinPrecios = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Sin precios',
    apellidos: 'Reportes',
    permisos: ['compras.reportes.ver', 'compras.facturas.ver', 'libro-de-compras.documentos.ver'],
  });
  soloReportes = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Solo reportes',
    apellidos: 'Ordenes',
    permisos: ['compras.reportes.ver'],
  });
  operador = await operadorDeLaCuenta(e.cuenta);
  atrasada = await ordenEnviada(lineaDeBodega(), { fecha: VIEJA, fechaEsperada: VIEJA });
  await recibido(atrasada, '25');
  flete = await ordenEnviada(lineaDeServicio());
  await recibido(flete, '1');
});

describe('pedido, recibido y facturado', () => {
  it('lo atrasado dice cuánto falta, desde cuándo y cuánto vale', async () => {
    const filas = await reporte('ordenes', '?cuales=atrasadas');

    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({
      Qué: 'Concentrado',
      Pedido: '40.0000',
      Recibido: '25.0000',
      'Falta por llegar': '15.0000',
      'Valor pedido': '11200.00',
      'Valor de lo que falta': '4200.00',
    });
    expect(Number(filas[0]!['Días de atraso'])).toBeGreaterThan(1000);
  });

  it('«todas» se acota por fecha y sin ver precios no sale ningún monto', async () => {
    const delMes = await reporte('ordenes', '?cuales=todas', sinPrecios);
    const conVieja = await reporte('ordenes', `?cuales=todas&desde=${VIEJA}`, sinPrecios);

    expect(delMes.map((f) => f.Qué)).toEqual(['Flete']);
    expect(conVieja).toHaveLength(2);
    expect(Object.keys(delMes[0]!)).not.toContain('Valor pedido');
    expect(JSON.stringify(conVieja)).not.toContain('11200');
  });

  it('se lleva a Excel con los mismos montos y pide su permiso', async () => {
    const excel = await propietario().get(`${REPORTES}/ordenes/exportar?cuales=pendientes`);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(excel.cuerpo as unknown as ExcelJS.Buffer);
    const celdas = JSON.stringify(libro.worksheets[0]!.getSheetValues());

    expect(excel.estado).toBe(200);
    expect(celdas).toContain('Pedido, recibido y facturado');
    expect(celdas).toContain('Concentrado');
    expect((await sinPrecios.get(`${REPORTES}/ordenes/exportar`)).estado).toBe(403);
  });
});

describe('lo recibido sin factura fuera de bodega', () => {
  it('sale el servicio conforme y no lo de bodega, que ya dice Inventarios; con su factura desaparece', async () => {
    const antes = await reporte('sin-factura');

    expect(antes).toEqual([
      expect.objectContaining({ Qué: 'Flete', 'Sin factura': '1.0000', 'Valor según la orden': '500.00' }),
    ]);

    const factura = await facturaDeServicio();
    await bien(ligar(factura.documentoId, cuerpoDe([parte(flete, factura.lineaIds[0]!, { cantidad: '1' })])));

    expect(await reporte('sin-factura')).toEqual([]);
  });
});

describe('lo devuelto que no se repone', () => {
  it('no queda como recibido sin factura', async () => {
    const linea = { ...lineaDeServicio(), cantidad: '4', precioUnitario: '125' };
    const orden = await ordenEnviada(linea);
    await recibido(orden, '4');
    const factura = await facturaDeServicio();
    await bien(ligar(factura.documentoId, cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '4' })])));
    const nota = await registrarDocumento(e, {
      ...{ tipo: 'nota_de_credito', serie: 'N', documentoAfectadoId: factura.documentoId },
      lineas: [{ conceptoId: e.conceptoId, total: '125.00' }],
    });
    const devuelta = parte(orden, nota.lineaIds[0]!, { cantidad: '1', repone: false });
    await bien(ligar(nota.documentoId, cuerpoDe([devuelta])));

    expect(await reporte('sin-factura')).toEqual([]);
  });
});

describe('diferencias aceptadas y compras sin orden', () => {
  it('lo aceptado sale con su motivo, y el monto solo para quien ve precios', async () => {
    const orden = await ordenEnviada(lineaDeBodega());
    await recibido(orden, '38');
    const factura = await facturaDeBodega('11800.00');
    await bien(ligar(factura.documentoId, cuerpoDe([parte(orden, factura.lineaIds[0]!, { cantidad: '40' })])));
    await bien(
      propietario().post(`${FACTURAS}/${factura.documentoId}/aceptar-diferencias`, {
        ordenId: orden.id,
        motivo: 'Se pagará así',
      }),
    );

    const filas = await reporte('diferencias');
    const ocultas = await reporte('diferencias', '', sinPrecios);

    expect(filas.map((f) => [f['Qué diferencia'], f.Motivo, f.Monto])).toEqual(
      expect.arrayContaining([
        ['Cobran de más', 'Se pagará así', '590.00'],
        ['Precio más alto', 'Se pagará así', '570.00'],
      ]),
    );
    expect(ocultas).toHaveLength(2);
    expect(Object.keys(ocultas[0]!)).not.toContain('Monto');
    expect((await soloReportes.get(`${REPORTES}/diferencias`)).estado).toBe(403);
  });

  it('una compra sin orden o ligada en parte sale; la ligada entera no', async () => {
    const orden = await ordenEnviada(lineaDeBodega({ cantidad: '10' }));
    const suelta = await facturaDeServicio();
    const partida = await facturaDeBodega('5600.00');
    await bien(
      ligar(partida.documentoId, cuerpoDe([parte(orden, partida.lineaIds[0]!, { cantidad: '10', total: '2800.00' })])),
    );

    const filas = await reporte('sin-orden');
    const sinMontos = await reporte('sin-orden', '', sinPrecios);

    expect(filas.map((f) => [f['Cómo está'], f['Total (Q)'], f['Sin orden (Q)']])).toEqual(
      expect.arrayContaining([
        ['Sin orden', '500.00', '500.00'],
        ['Solo una parte tiene orden', '5600.00', '2800.00'],
      ]),
    );
    // Las tres facturas ligadas enteras en las pruebas de arriba no salen.
    expect(filas).toHaveLength(2);
    expect(Object.keys(sinMontos[0]!)).not.toContain('Total (Q)');
    expect((await soloReportes.get(`${REPORTES}/sin-orden`)).estado).toBe(403);
    expect(suelta.documentoId).toBeTruthy();
  });
});

describe('lo pedido que aún no llega', () => {
  it('suma por producto lo de las órdenes enviadas, sin borradores, servicios ni lo ya llegado', async () => {
    await bien(
      propietario().post('/api/compras/ordenes', {
        proveedorId: e.proveedorId,
        fecha: HOY,
        lineas: [lineaDeBodega({ cantidad: '100' })],
      }),
    );

    const [respuesta] = await mediador.preguntarATodos(operador, 'compras.pedido_por_llegar', {});

    // 15 de la atrasada, 2 de la de 38 recibidos y 10 de la de una parte ligada.
    expect(respuesta!.respuesta.filas).toEqual([
      { articuloId: e.articuloId, unidadId: e.referencias.unidadBaseId, cantidad: '27.0000' },
    ]);
  });
});

describe('según los módulos de la cuenta', () => {
  const cuentaCon = (nombre: string, modulos: string[]) =>
    darDeAltaCuenta(entorno, { nombre, usuario: nombre, modulos: ['terceros', 'libro-de-compras', ...modulos] });

  it('sin Órdenes de compra no hay reportes ni ligas que ofrecer', async () => {
    const { propietario: ajeno } = await cuentaCon('reportessinordenes', []);

    expect((await ajeno.get(`${REPORTES}/ordenes`)).estado).toBe(403);
    expect((await ajeno.get(`${REPORTES}/ordenes/exportar`)).estado).toBe(403);
  });

  it('sin Inventarios, «recibido sin factura» no lo nombra', async () => {
    const { propietario: sinBodega } = await cuentaCon('reportessinbodega', ['compras']);

    const respuesta = await sinBodega.get(`${REPORTES}/sin-factura`);

    expect(respuesta.estado).toBe(200);
    expect(JSON.stringify(respuesta.cuerpo)).not.toContain('Inventarios');
  });
});
