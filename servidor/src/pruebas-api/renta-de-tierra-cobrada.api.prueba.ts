/**
 * La renta de tierra cobrada, de punta a punta, con la nomenclatura sugerida: un concepto y un producto de servicio,
 * «Venta con factura» y su cobro dejan un solo cobro, una sola línea en el Libro de ventas y la partida a 4.2.08 con el
 * IVA aparte.
 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { importarExcel } from './soporte/apertura-por-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { conFactura, prepararConFactura, REGISTRAR_CON_FACTURA } from './ventas-con-factura.soporte.js';
import type { EscenarioConFactura } from './ventas-con-factura.soporte.js';
import { PAGOS } from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;
let productoId: string;
const cuentaPorCodigo = new Map<string, string>();

async function importarNomenclatura(): Promise<void> {
  const { propietario } = e.cuenta;
  const fecha = `${HOY.slice(0, 4)}-01-01`;
  await fijarElInicioDeLaEmpresa(e.cuenta, fecha);
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    ...{ fecha, caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const contenido = await readFile(join(process.cwd(), '../docs/plantillas/contabilidad-nomenclatura-finca.xlsx'));
  const importada = await importarExcel(propietario, '/api/contabilidad/cuentas', { contenido, ensayo: false });
  expect(importada.cuerpo).toMatchObject({ guardado: true, errores: [] });
  const cuentas = (await propietario.get('/api/contabilidad/cuentas')).cuerpo as { id: string; codigo: string }[];
  for (const { id, codigo } of cuentas) cuentaPorCodigo.set(codigo, id);
}

async function enlazar(rol: string, codigo: string, llave: string | null = null): Promise<void> {
  const cuentaId = cuentaPorCodigo.get(codigo);
  const enlace = await e.cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
  expect(enlace.estado, `${rol}: ${JSON.stringify(enlace.cuerpo)}`).toBe(200);
}

/** Lo que la finca hace una sola vez: el concepto, su cuenta enlazada a mano y el producto de servicio. */
async function prepararLaRenta(): Promise<void> {
  const { propietario } = e.cuenta;
  const concepto = await propietario.post('/api/libro-de-ventas/conceptos-de-ingreso', {
    ...{ nombre: 'Renta de tierra', tipo: 'servicio', activo: true },
  });
  expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
  await enlazar('ingresos_por_ventas', '4.1.01');
  await enlazar('ingresos_por_ventas', '4.2.08', concepto.cuerpo.id);
  const producto = await propietario.post('/api/cuentas-por-cobrar/productos', {
    ...{ nombre: 'Renta de tierra', codigo: null, tipo: 'servicio', articuloId: null, descarga: null },
    ...{ precio: '11200.00', categoriaDeVenta: null, conceptoDeIngresoId: concepto.cuerpo.id },
    ...{ claseFiscal: 'gravada', activo: true, componentes: [] },
  });
  expect(producto.estado, JSON.stringify(producto.cuerpo)).toBe(201);
  productoId = producto.cuerpo.id;
}

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'rentadetierra', ['contabilidad']);
  await importarNomenclatura();
  await enlazar('clientes', '1.1.03');
  await enlazar('iva_debito_fiscal', '2.1.13');
  await enlazar('valores_por_depositar', '1.1.01');
  await enlazar('caja_de_ventas', '1.1.11');
  await prepararLaRenta();
});

const saldo = (codigo: string) => saldoDeLaCuenta(cuentaPorCodigo.get(codigo)!);

async function cobrar(monto: string): Promise<void> {
  const deuda = (await e.dueno.get(`${PAGOS}/clientes/${e.clienteId}/cargos`)).cuerpo;
  const pago = await e.dueno.post(PAGOS, {
    ...{ turnoId: e.turnoId, clienteId: e.clienteId, medioId: e.medios.efectivo, monto },
    aplicaciones: [{ cargoId: deuda.cargos[0].id, monto }],
    claveDeIdempotencia: randomUUID(),
  });
  expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
}

describe('la renta de tierra cobrada', () => {
  it('se factura y se cobra una sola vez, con una línea en el libro y su partida a 4.2.08 con el IVA aparte', async () => {
    const venta = await e.dueno.post(
      REGISTRAR_CON_FACTURA,
      conFactura(e, { lineas: [{ productoId, cantidad: '1', precioUnitario: '11200.00' }] }),
    );
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    await cobrar('11200.00');
    await e.dueno.post(`${RUTA_DE_HECHOS}/reprocesar`, {});

    const libro = await e.dueno.get(`/api/libro-de-ventas/libro/${HOY.slice(0, 7)}`);
    expect(libro.cuerpo.filas).toHaveLength(1);
    expect(libro.cuerpo.resumen.debitoFiscalDelPeriodo).toBe('1200.00');
    const [cobros] = await comoPropietario<{ total: string }>(
      `select count(*)::text as total from cuentas_por_cobrar.cobros where empresa_id = $1 and estado = 'vigente'`,
      [e.cuenta.empresaId],
    );
    expect(cobros!.total).toBe('1');
    expect((await e.dueno.get(`${PAGOS}/clientes/${e.clienteId}/cargos`)).cuerpo.saldo).toBe('0.00');
    expect(await saldo('4.2.08')).toBe(-1_000_000);
    expect(await saldo('4.1.01')).toBe(0);
    expect(await saldo('2.1.13')).toBe(-120_000);
    expect(await saldo('1.1.03')).toBe(0);
    expect((await saldo('1.1.01')) + (await saldo('1.1.11'))).toBe(1_120_000);
  });
});
