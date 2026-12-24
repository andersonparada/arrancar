/**
 * CXC-6: saldos iniciales de clientes (documentos y saldos a favor), su corrección y eliminación, la cuenta de apertura,
 * el cuadre, la revisión del cierre de la carga y el Excel.
 */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = `${RUTA_DE_CARTERA}/saldos-iniciales`;
const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const INICIO = '2026-01-01';
const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;
let soloVer: ClienteApi;

const carga = () => `/api/empresas/${e.escenario.cuenta.empresaId}/carga-inicial`;
const solicitud = (cambios: Record<string, unknown> = {}) => ({
  clienteId: e.clienteId,
  tipo: 'factura',
  serie: 'V',
  numero: '1',
  fechaEmision: '2025-11-15',
  total: '500.00',
  saldoPendiente: '300.00',
  ...cambios,
});
const crear = (cambios: Record<string, unknown> = {}) => e.propietario.post(RUTA, solicitud(cambios));
const apertura = (cargoId: string, monto: string) =>
  e.propietario.post(`${RUTA_DE_CARTERA}/cobros/apertura`, {
    clienteId: e.clienteId,
    aplicaciones: [{ cargoId, monto }],
    motivo: 'Cobrado antes del corte',
  });

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cxcsaldosini');
  soloVer = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
    nombres: 'Vera',
    apellidos: 'Saldos',
    permisos: ['cuentas-por-cobrar.saldos-iniciales.ver'],
  });
});

describe('carga de saldos iniciales', () => {
  it('sin fecha de inicio no se puede cargar', async () => {
    expect((await crear()).cuerpo.error.codigo).toBe('fecha_de_inicio_sin_registrar');
    expect((await e.propietario.put(carga(), { fechaDeInicio: INICIO })).estado).toBeLessThan(300);
  });

  it('carga un documento con su vencimiento propuesto, lo lista y no repite', async () => {
    const creado = await crear();
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo).toMatchObject({ vencimiento: '2025-12-15', saldoActual: '300.00', total: '500.00' });
    expect((await crear()).cuerpo.error.codigo).toBe('saldo_inicial_repetido');
    const tarde = await crear({ numero: '2', fechaEmision: INICIO });
    expect(tarde.cuerpo.error.codigo).toBe('emision_no_anterior_al_inicio');
    const lista = await soloVer.get(RUTA);
    expect(lista.cuerpo).toMatchObject({ total: 1, carga: { fechaDeInicio: INICIO, cerrada: false } });
    expect((await soloVer.post(RUTA, solicitud({ numero: '3' }))).estado).toBe(403);
  });

  it('corrige anulando el anterior, que no cuenta a ninguna fecha, y elimina con motivo y auditoría', async () => {
    const creado = await crear({ numero: '10' });
    const corregido = await e.propietario.put(
      `${RUTA}/${creado.cuerpo.id}`,
      solicitud({ numero: '10', saldoPendiente: '200.00' }),
    );
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect((await e.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(404);
    const borrado = await e.propietario.delete(`${RUTA}/${corregido.cuerpo.id}`, { motivo: 'Estaba de más' });
    expect(borrado.estado).toBe(204);
    const auditoria = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'cuentas-por-cobrar.saldos-iniciales' and empresa_id = $1
       order by creado_en`,
      [e.escenario.cuenta.empresaId],
    );
    expect(auditoria.map(({ accion }) => accion)).toEqual(['corregir', 'eliminar']);
    const contables = await comoPropietario(
      `select id from cuentas_por_cobrar.documentos where empresa_id = $1 and estado = 'anulado'
         and (anulado_en at time zone 'America/Guatemala')::date <> fecha_emision`,
      [e.escenario.cuenta.empresaId],
    );
    expect(contables).toEqual([]);
  });

  it('un saldo a favor queda como recibo interno, se ve en el cuadre y se puede eliminar', async () => {
    const saldo = await crear({
      tipo: 'saldo_a_favor',
      serie: null,
      numero: null,
      total: null,
      saldoPendiente: '75',
      claseDelSaldoAFavor: 'cobro',
      anticipoDe: 'ninguno',
    });
    expect(saldo.estado, JSON.stringify(saldo.cuerpo)).toBe(201);
    expect(saldo.cuerpo).toMatchObject({ claseDelSaldoAFavor: 'cobro', saldoActual: '75.00' });
    const cuadre = await e.propietario.get(`${RUTA}/cuadre`);
    const cifras = cuadre.cuerpo.revision.cifras as Array<{ clave: string; valor: string }>;
    expect(cifras.find(({ clave }) => clave === 'saldos_a_favor')?.valor).toBe('75.00');
    const anular = await e.propietario.post(`${RUTA_DE_CARTERA}/cobros/${saldo.cuerpo.id}/anular`, { motivo: 'x' });
    expect(anular.cuerpo.error.codigo).toBe('cobro_no_se_anula_aqui');
    const borrado = await e.propietario.delete(`${RUTA}/${saldo.cuerpo.id}`, { motivo: 'No era' });
    expect(borrado.estado).toBe(204);
  });
});

describe('cuenta de apertura', () => {
  it('pide movimientos con la carga abierta; con ellos cobra sin dinero y bloquea cambiar el saldo', async () => {
    const creado = await crear({ numero: '20' });
    expect((await apertura(creado.cuerpo.id, '100.00')).cuerpo.error.codigo).toBe('corrija_el_saldo_inicial');
    const cobro = await e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      cuentaBancariaId: e.cuentaBancariaId,
      monto: '50.00',
      aplicaciones: [{ cargoId: creado.cuerpo.id, monto: '50.00' }],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    const aplicado = await apertura(creado.cuerpo.id, '100.00');
    expect(aplicado.estado, JSON.stringify(aplicado.cuerpo)).toBe(201);
    expect(aplicado.cuerpo).toMatchObject({ forma: 'cuenta_de_apertura', fecha: INICIO, movimientoId: null });
    expect((await e.documento(creado.cuerpo.id)).saldo).toBe('150.00');
    const borrado = await e.propietario.delete(`${RUTA}/${creado.cuerpo.id}`, { motivo: 'x' });
    expect(borrado.cuerpo.error.codigo).toBe('saldo_inicial_con_movimientos');
  });
});

describe('Excel', () => {
  it('la plantilla importa todo o nada y exporta lo cargado', async () => {
    const plantilla = (await e.propietario.get(`${RUTA}/plantilla`)).cuerpo as Buffer;
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(plantilla as unknown as ExcelJS.Buffer);
    const hoja = libro.worksheets[0]!;
    const fila: Record<string, string | number> = {
      Cliente: 'Distribuidora Quiroa',
      Tipo: 'Factura',
      Número: 'X-1',
      'Fecha de emisión': '01/12/2025',
      Total: 90,
      'Saldo pendiente': 90,
    };
    hoja.getRow(1).eachCell((celda, columna) => {
      const valor = fila[String(celda.value).replace(' *', '')];
      if (valor !== undefined) hoja.getRow(2).getCell(columna).value = valor;
    });
    const contenido = Buffer.from(await libro.xlsx.writeBuffer());
    const importado = await e.propietario.subirImagen('POST', `${RUTA}/importar?ensayo=false`, {
      nombreArchivo: 'saldos.xlsx',
      tipoMime: TIPO_EXCEL,
      contenido,
    });
    expect(importado.estado, JSON.stringify(importado.cuerpo)).toBe(200);
    expect(importado.cuerpo).toMatchObject({ errores: [] });
    const lista = await e.propietario.get(RUTA);
    expect(lista.cuerpo.elementos).toEqual(expect.arrayContaining([expect.objectContaining({ numero: 'X-1' })]));
    expect((await e.propietario.get(`${RUTA}/exportar`)).estado).toBe(200);
  });
});

describe('carga inicial', () => {
  it('responde la revisión del cierre y, ya cerrada, los saldos quedan de solo lectura', async () => {
    const revision = await e.propietario.get(`${carga()}/revision-de-cierre`);
    expect(JSON.stringify(revision.cuerpo)).toContain('Ventas y cobros');
    const cerrada = await e.propietario.post(`${carga()}/cerrar`, { motivo: 'Listo' });
    expect(cerrada.estado, JSON.stringify(cerrada.cuerpo)).toBeLessThan(300);
    expect((await crear({ numero: '30' })).cuerpo.error.codigo).toBe('carga_inicial_cerrada');
  });
});
