/**
 * CXC-1s (§24.10-L1): con la cartera apagada una factura a crédito queda en «Clientes sin auxiliar»; al encenderla, la
 * bandeja la ingresa por su saldo como cargo (y los saldos a favor como abonos), Libro de ventas escribe la baja y el
 * documento pasa a tener destino: sus notas, anulaciones y retenciones llegan a la cartera.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  documentoDeVentaDePrueba,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA_LIBRO,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { fijarTopeDeCobroDirecto } from './ventas-y-cobros.soporte.js';

const RUTA = '/api/cuentas-por-cobrar';
const BANDEJA = `${RUTA}/sin-cartera`;
const entorno = usarEntornoApi();
let escenario: EscenarioDeVentas;

const propietario = (): ClienteApi => escenario.cuenta.propietario;

const cartera = (encendida: boolean) =>
  comoPropietario(
    'update cuentas_por_cobrar.funciones_de_empresa set cartera = $2, credito = $2 where empresa_id = $1',
    [escenario.cuenta.empresaId, encendida],
  );

async function facturar(numero: string, liquidacion: unknown, cambios: Record<string, unknown> = {}) {
  await cartera(false);
  const cuerpo = documentoDeVentaDePrueba(escenario, { serie: 'SC', numero, liquidacion, ...cambios });
  const respuesta = await propietario().post(RUTA_LIBRO, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  await cartera(true);
  return respuesta.cuerpo.documento.id as string;
}

const porCobrar = (monto: string) => ({ clase: 'por_cobrar_sin_cartera', monto });
const bandeja = async () => (await propietario().get(BANDEJA)).cuerpo as Array<Record<string, any>>;
const deLaBandeja = async (documentoId: string) => (await bandeja()).filter((p) => p.documentoId === documentoId);
const ingresar = (documentoId: string, clase = 'por_cobrar_sin_cartera') =>
  propietario().post(`${BANDEJA}/ingresar`, { documentos: [{ documentoId, clase }] });
const enCartera = async (documentoId: string) =>
  (
    await propietario().get(`${RUTA}/documentos?clienteId=${escenario.clienteId}&estado=todos&limite=100`)
  ).cuerpo.elementos
    .filter((d: Record<string, unknown>) => d.documentoId === documentoId)
    .sort((a: Record<string, string>, b: Record<string, string>) => a.clase!.localeCompare(b.clase!));
const anular = (documentoId: string, cuerpo: Record<string, unknown> = {}) =>
  propietario().post(`${RUTA_LIBRO}/${documentoId}/anular`, {
    causa: 'error_de_captura',
    motivo: 'Prueba',
    ...cuerpo,
  });

beforeAll(async () => {
  escenario = await prepararEscenarioDeVentas(entorno, 'carterasinaux', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-cobrar',
  ]);
});

describe('bandeja «Por cobrar sin cartera»', () => {
  it('ingresa la factura por su saldo como cargo, da la baja y no la deja ingresar dos veces', async () => {
    const id = await facturar('1', [porCobrar('1000.00'), { clase: 'valores_por_depositar', monto: '120.00' }]);
    expect(await deLaBandeja(id)).toEqual([
      expect.objectContaining({
        clase: 'por_cobrar_sin_cartera',
        total: '1120.00',
        saldo: '1000.00',
        clienteNombre: 'Distribuidora Quiroa',
        impedimento: null,
      }),
    ]);

    const respuesta = await ingresar(id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await enCartera(id)).toEqual([
      expect.objectContaining({ origen: 'sin_auxiliar', clase: 'cargo', total: '1000.00', saldo: '1000.00' }),
    ]);
    expect(await deLaBandeja(id)).toEqual([]);
    expect((await ingresar(id)).cuerpo.error.codigo).toBe('sin_saldo_sin_cartera');
    const bajas = await comoPropietario(
      'select monto, clase, forma from libro_de_ventas.bajas_sin_cartera where documento_id = $1',
      [id],
    );
    expect(bajas).toEqual([{ monto: '1000.00', clase: 'por_cobrar_sin_cartera', forma: 'ingreso_a_cartera' }]);
    const auditoria = await comoPropietario(
      "select 1 from core.auditoria where recurso = 'cuentas-por-cobrar.documentos' and accion = 'crear' and cuenta_id = $1",
      [escenario.cuenta.cuentaId],
    );
    expect(auditoria.length).toBeGreaterThan(0);
  });

  it('con la cartera apagada no ingresa nada', async () => {
    const id = await facturar('2', [porCobrar('1120.00')]);
    await cartera(false);

    const respuesta = await ingresar(id);

    expect(respuesta.cuerpo.error.codigo).toBe('cartera_no_disponible');
    await cartera(true);
    expect(await enCartera(id)).toEqual([]);
  });

  it('la nota sobre una factura ingresada llega a la cartera y baja el cargo', async () => {
    const factura = await facturar('3', [porCobrar('1120.00')]);
    await ingresar(factura);

    const nota = await propietario().post(
      RUTA_LIBRO,
      documentoDeVentaDePrueba(escenario, {
        tipo: 'nota_de_credito',
        serie: 'SC',
        numero: 'N3',
        documentoAfectadoId: factura,
        lineas: [{ conceptoDeIngresoId: escenario.conceptoId, total: '112.00' }],
      }),
    );

    expect(nota.estado, JSON.stringify(nota.cuerpo)).toBe(201);
    expect(await enCartera(factura)).toEqual([expect.objectContaining({ saldo: '1008.00' })]);
  });

  it('el saldo a favor de una factura anulada entra como abono libre', async () => {
    const id = await facturar('4', [{ clase: 'valores_por_depositar', monto: '1120.00' }]);
    expect((await anular(id, { liquidacion: { destinoDelDinero: 'saldo_a_favor' } })).estado).toBe(200);

    expect(await deLaBandeja(id)).toEqual([
      expect.objectContaining({ clase: 'saldo_a_favor_sin_cartera', saldo: '1120.00' }),
    ]);
    const respuesta = await ingresar(id, 'saldo_a_favor_sin_cartera');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await enCartera(id)).toEqual([
      expect.objectContaining({ origen: 'sin_auxiliar', clase: 'abono', vencimiento: null, saldo: '1120.00' }),
    ]);
    expect(await deLaBandeja(id)).toEqual([]);
  });

  it('al anular en el libro una factura ingresada se anula su cargo', async () => {
    const id = await facturar('5', [porCobrar('1120.00')]);
    await ingresar(id);

    const respuesta = await anular(id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await enCartera(id)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
  });

  it('pide su propio permiso', async () => {
    const lector = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Lectora',
      apellidos: 'De cartera',
      permisos: ['cuentas-por-cobrar.documentos.ver'],
    });

    expect((await lector.get(BANDEJA)).estado).toBe(403);
    expect((await lector.post(`${BANDEJA}/ingresar`, { documentos: [] })).estado).toBeGreaterThanOrEqual(400);
  });

  it('una retención anterior al ingreso ya rebajó el saldo y la cartera no la vuelve a descontar; una posterior sí', async () => {
    const id = await facturar('6', [porCobrar('1120.00')]);
    const informar = (regla: string) =>
      propietario().post('/api/libro-de-ventas/retenciones', {
        documentoId: id,
        regla,
        base: '1000.00',
        monto: '100.00',
      });
    const anterior = await informar('iva_sector_publico');
    expect(anterior.estado, JSON.stringify(anterior.cuerpo)).toBe(201);
    expect(await deLaBandeja(id)).toEqual([expect.objectContaining({ saldo: '1020.00' })]);
    await ingresar(id);
    const posterior = await informar('isr_opcional_simplificado');
    const cobrar = (retencionId: string) =>
      propietario().post(`${RUTA}/cobros`, {
        clienteId: escenario.clienteId,
        forma: 'solo_retenciones',
        monto: '0.00',
        fecha: HOY,
        retenciones: [{ retencionId }],
      });

    const repetida = await cobrar(anterior.cuerpo.resultado.id);
    const nueva = await cobrar(posterior.cuerpo.resultado.id);

    expect(repetida.cuerpo.error.codigo).toBe('retencion_no_disponible');
    expect(nueva.estado, JSON.stringify(nueva.cuerpo)).toBe(201);
    expect(await enCartera(id)).toEqual([expect.objectContaining({ saldo: '920.00' })]);
  });

  it('si el cargo ingresado ya se había cobrado y la factura se anula, lo cobrado queda a favor', async () => {
    const id = await facturar('7', [porCobrar('1120.00')]);
    await ingresar(id);
    await fijarTopeDeCobroDirecto(entorno, escenario.cuenta.empresaId, 1000);
    const [cargo] = await enCartera(id);
    const cobro = await propietario().post(`${RUTA}/cobros`, {
      clienteId: escenario.clienteId,
      forma: 'directo',
      medio: 'transferencia',
      referencia: 'T-7',
      monto: '500.00',
      fecha: HOY,
      aplicaciones: [{ cargoId: cargo.id, monto: '500.00' }],
    });
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);

    const respuesta = await anular(id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await enCartera(id)).toEqual([expect.objectContaining({ estado: 'anulado' })]);
    const despues = await propietario().get(`${RUTA}/cobros/${cobro.cuerpo.id}`);
    expect(despues.cuerpo.saldoAFavor).toBe('500.00');
  });
});
