/**
 * CXC-7: la cuenta de apertura no es dinero cobrado (va en su propia sección de «Cobros realizados») y ni ella ni el
 * aplicar o cruzar un saldo a favor reinician el plazo del aviso de prescripción.
 */
import ExcelJS from 'exceljs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { filasDeExcel } from './soporte/apertura-por-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { cargarSaldo, cargaDe, fijarElInicio, INICIO } from './soporte/escenario-de-saldos-de-clientes.js';
import { solicitudDeFavor, solicitudDeSaldo } from './soporte/escenario-de-saldos-de-clientes.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const REPORTES = `${RUTA}/reportes`;
const ENERO = 'desde=2026-01-01&hasta=2026-01-31';
const FEBRERO = 'desde=2026-02-01&hasta=2026-02-28';
const APLICADO_EL = '2026-12-01';
let e: EscenarioDeCobrosApi;
let lector: EscenarioDeCobrosApi['propietario'];

const clientes = {} as Record<'cobrado' | 'anulado' | 'vieja' | 'pagada' | 'aplicada' | 'cruzada' | 'nueva', string>;
const nombres = ['Ana', 'Beto', 'Carla', 'Delia', 'Elsa', 'Fabio', 'Gina', 'Hugo', 'Ines', 'Juan'];

/** Cada prueba con su usuario: el límite de reportes y de exportaciones es por usuario. */
beforeEach(async () => {
  lector = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
    ...{ nombres: nombres.shift()!, apellidos: 'Apertura' },
    permisos: ['ver', 'exportar'].map((accion) => `cuentas-por-cobrar.reportes-de-cartera.${accion}`),
  });
});

const exigir = (respuesta: { estado: number; cuerpo: unknown }, estado: number) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);

async function cobrarPorBanco(clienteId: string, fecha: string, monto = '5000.00') {
  const respuesta = await e.cobrar({
    ...{ clienteId, fecha, monto, forma: 'deposito', medio: 'transferencia', cuentaBancariaId: e.cuentaBancariaId },
    ...{ anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'cobro' },
  });
  exigir(respuesta, 201);
}

async function aplicarApertura(clienteId: string, cargoId: string, { monto = '11200.00', fecha = INICIO } = {}) {
  const respuesta = await e.propietario.post(`${RUTA}/cobros/apertura`, {
    ...{ clienteId, fecha, motivo: 'Cobrado antes del corte' },
    aplicaciones: [{ cargoId, monto }],
  });
  exigir(respuesta, 201);
  return respuesta.cuerpo.id as string;
}

const cargar = (solicitud: Record<string, unknown>) => cargarSaldo(e.propietario, solicitud);

const cargarVencida = (clienteId: string, numero: string, vencimiento: string) =>
  cargar(
    solicitudDeSaldo(clienteId, {
      numero,
      fechaEmision: '2023-02-13',
      vencimiento,
      total: '1000.00',
      saldoPendiente: '1000.00',
    }),
  );

/** Los saldos iniciales de cada cliente, con la carga todavía abierta. */
async function cargarSaldos() {
  const cargos = {
    cobrado: await cargar(solicitudDeSaldo(clientes.cobrado, { numero: 'A-1' })),
    anulado: await cargar(solicitudDeSaldo(clientes.anulado, { numero: 'A-2' })),
    vieja: await cargarVencida(clientes.vieja, 'P-1', '2023-03-15'),
    pagada: await cargarVencida(clientes.pagada, 'P-2', '2023-03-15'),
    aplicada: await cargarVencida(clientes.aplicada, 'P-3', '2024-02-01'),
    cruzada: await cargarVencida(clientes.cruzada, 'P-4', '2024-02-01'),
    nueva: await cargarVencida(clientes.nueva, 'P-5', '2024-02-01'),
  };
  const favor = (clienteId: string, clase = 'cobro') =>
    cargar(solicitudDeFavor(clienteId, { fechaEmision: '2024-03-10', claseDelSaldoAFavor: clase }));
  const favores = {
    aplicada: await favor(clientes.aplicada),
    cruzada: await favor(clientes.cruzada, 'pago_de_control'),
    nueva: await favor(clientes.nueva),
  };
  return { cargos, favores };
}

async function sembrarMovimientos() {
  const { cargos, favores } = await cargarSaldos();
  exigir(await e.propietario.post(`${cargaDe(e.escenario.cuenta)}/cerrar`, { motivo: 'Listo' }), 200);
  await cobrarPorBanco(clientes.cobrado, '2026-01-20');
  await aplicarApertura(clientes.cobrado, cargos.cobrado, { fecha: '2026-01-15' });
  const porAnular = await aplicarApertura(clientes.anulado, cargos.anulado, { fecha: '2026-01-10' });
  exigir(await e.propietario.post(`${RUTA}/cobros/${porAnular}/anular`, { motivo: 'No era' }), 200);
  await fechaDeAnulacion(porAnular, '2026-02-10');
  await aplicarApertura(clientes.vieja, cargos.vieja, { monto: '200.00' });
  await aplicarApertura(clientes.pagada, cargos.pagada, { monto: '200.00' });
  await cobrarPorBanco(clientes.pagada, INICIO, '10.00').then(() => aplicarElCobro(clientes.pagada, cargos.pagada));
  const linea = (cargoId: string) => ({ aplicaciones: [{ cargoId, monto: '10.00' }], fecha: APLICADO_EL });
  for (const clave of ['aplicada', 'nueva'] as const) {
    exigir(await e.propietario.post(`${RUTA}/cobros/${favores[clave]}/aplicar`, linea(cargos[clave])), 200);
  }
  const cruce = { cargoId: cargos.cruzada, monto: '10.00', motivo: 'Pidió cruzar', fecha: APLICADO_EL };
  exigir(await e.propietario.post(`${RUTA}/cobros/${favores.cruzada}/cruzar`, cruce), 200);
  const nuevo = await e.cobrar({
    ...{ clienteId: clientes.nueva, fecha: APLICADO_EL, monto: '10.00', forma: 'deposito', medio: 'transferencia' },
    ...{ cuentaBancariaId: e.cuentaBancariaId, aplicaciones: [{ cargoId: cargos.nueva, monto: '10.00' }] },
  });
  exigir(nuevo, 201);
}

/** El recibo de Q10 del cliente, aplicado a su factura con la fecha del inicio. */
async function aplicarElCobro(clienteId: string, cargoId: string) {
  const [recibo] = await comoPropietario<{ id: string }>(
    `select id from cuentas_por_cobrar.cobros where cliente_id = $1 and forma = 'deposito'`,
    [clienteId],
  );
  const cuerpo = { aplicaciones: [{ cargoId, monto: '10.00' }], fecha: INICIO };
  exigir(await e.propietario.post(`${RUTA}/cobros/${recibo!.id}/aplicar`, cuerpo), 200);
}

/** Anular por la API lo fecha hoy: el día de la anulación se pone como el dueño de la base. */
const fechaDeAnulacion = (cobroId: string, fecha: string) =>
  comoPropietario('update cuentas_por_cobrar.cobros set fecha_de_anulacion = $2 where id = $1', [cobroId, fecha]);

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cxcreporteapertura');
  await fijarElInicio(e.escenario.cuenta);
  for (const clave of ['cobrado', 'anulado', 'vieja', 'pagada', 'aplicada', 'cruzada', 'nueva'] as const) {
    clientes[clave] = (await registrarCliente(e.escenario.cuenta, `Cliente ${clave}`)).clienteId;
  }
  await sembrarMovimientos();
});

const ver = async (ruta: string) => {
  const respuesta = await lector.get(`${REPORTES}/${ruta}`);
  exigir(respuesta, 200);
  return respuesta.cuerpo;
};

const cobros = (periodo: string, clienteId: string, extra = '') =>
  ver(`cobros-realizados?${periodo}&clienteId=${clienteId}${extra}`);

describe('cobros realizados y la cuenta de apertura', () => {
  it('lo aplicado a la apertura no es cobrado y va en su sección, también en el Excel', async () => {
    const reporte = await cobros(ENERO, clientes.cobrado);
    expect(reporte.totales).toMatchObject({ cobrado: '5000.00', aplicadoFormal: '0.00' });
    expect(reporte.totales.porForma).toEqual([{ concepto: 'deposito', monto: '5000.00' }]);
    expect(reporte.totales.porMedio).toEqual([{ concepto: 'transferencia', monto: '5000.00' }]);
    expect(reporte.totales.porCuentaBancaria).toEqual([{ concepto: 'Cuenta de cobros', monto: '5000.00' }]);
    expect(reporte.apertura).toMatchObject({ total: '11200.00', enOtraClase: null });
    expect(reporte.apertura.filas).toEqual([
      expect.objectContaining({ monto: '11200.00', motivo: 'Cobrado antes del corte', suma: true }),
    ]);
    expect(reporte.apertura.filas[0].documentos).toContain('A-1');
    expect(reporte.apertura.filas[0].registradoPor).toBeTruthy();
    const contenido = (await ver(`cobros-realizados/exportar?${ENERO}&clienteId=${clientes.cobrado}`)) as Buffer;
    expect(await filasDeExcel(contenido)).toHaveLength(2);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(contenido as unknown as ExcelJS.Buffer);
    expect(libro.worksheets.map((hoja) => hoja.name)).toEqual(['Cobros realizados', 'Cuenta de apertura', 'Notas']);
    expect(await filasDeExcel(contenido, 1)).toHaveLength(2);
    expect((await filasDeExcel(contenido, 2)).flat()).toContain(
      'Dado por cobrado con la cuenta de apertura (sin dinero): Q 11200.00.',
    );
  });

  it('el filtro de cuenta no la limita y no la cuenta como excluida', async () => {
    const reporte = await cobros(ENERO, clientes.cobrado, `&cuentaBancariaId=${e.cuentaBancariaId}`);
    expect(reporte).toMatchObject({ excluido: '0.00', apertura: { total: '11200.00' } });
    expect(reporte.apertura.notas).toContain('No la limitan los filtros de forma, medio ni cuenta.');
    const porForma = await lector.get(`${REPORTES}/cobros-realizados?forma=cuenta_de_apertura`);
    expect(porForma.estado).toBe(400);
  });

  it('con «Solo de control» no suma y dice cuánto quedó en la otra clase', async () => {
    const reporte = await cobros(ENERO, clientes.cobrado, '&clase=control');
    expect(reporte.apertura).toMatchObject({ total: '0.00', enOtraClase: '11200.00', filas: [] });
  });

  it('anulada en febrero: enero no cambia y febrero la marca sin sumar; anulada en enero, enero da cero', async () => {
    const enero = await cobros(ENERO, clientes.anulado);
    expect(enero.apertura).toMatchObject({ total: '11200.00', filas: [{ suma: true, estado: 'anulado' }] });
    const febrero = await cobros(FEBRERO, clientes.anulado);
    expect(febrero.totales.cobrado).toBe('0.00');
    expect(febrero.anulados).toEqual([]);
    expect(febrero.apertura).toMatchObject({ total: '0.00', filas: [{ suma: false, monto: '11200.00' }] });
    await comoPropietario(
      `update cuentas_por_cobrar.cobros set fecha_de_anulacion = '2026-01-20' where cliente_id = $1`,
      [clientes.anulado],
    );
    const dentro = await cobros(ENERO, clientes.anulado);
    expect(dentro.apertura).toMatchObject({ total: '0.00', filas: [{ suma: false, monto: '11200.00' }] });
  });
});

const prescritos = async (clienteId: string, corte: string) =>
  (await ver(`antiguedad?corte=${corte}&clienteId=${clienteId}`)).filas.reduce(
    (suma: number, fila: { documentosQuePodrianEstarPrescritos: number }) =>
      suma + fila.documentosQuePodrianEstarPrescritos,
    0,
  );

describe('aviso de prescripción', () => {
  it('la cuenta de apertura no reinicia el plazo; un cobro del cliente sí', async () => {
    expect(await prescritos(clientes.vieja, INICIO)).toBe(1);
    expect(await prescritos(clientes.pagada, INICIO)).toBe(0);
    const antiguedad = await ver(`antiguedad?corte=${INICIO}`);
    expect(antiguedad.avisoDePrescripcion).toContain('consultar a su abogado');
  });

  it('un saldo a favor aplicado o cruzado cuenta desde la fecha del recibo', async () => {
    expect(await prescritos(clientes.aplicada, APLICADO_EL)).toBe(1);
    expect(await prescritos(clientes.cruzada, APLICADO_EL)).toBe(1);
    expect(await prescritos(clientes.nueva, APLICADO_EL)).toBe(0);
  });

  it('los años del aviso van de 1 a 5', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.escenario.cuenta.empresaId });
    const configurar = (valor: number) =>
      entorno.soporte.put('/api/configuracion/cuentas-por-cobrar.prescripcion.anios_de_aviso', {
        nivel: 'empresa',
        valor,
      });
    exigir(await configurar(5), 204);
    expect((await configurar(6)).estado).toBeGreaterThanOrEqual(400);
    expect(await prescritos(clientes.vieja, INICIO)).toBe(0);
  });
});
