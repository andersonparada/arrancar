/**
 * LC-DP-9: una compra pagada en efectivo baja sola del dinero guardado (casos mínimos del contador), sus permisos y lo
 * que el proveedor devuelve.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { configurarEmpresa, registrarProveedor, RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import { cobrarDeContado, dejarGuardado } from './soporte/escenario-de-pago-con-lo-guardado.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  bien,
  ComprasConLoGuardado,
  documentosGuardados,
  EFECTIVO,
  entradaDe,
  salidaDe,
} from './soporte/escenario-de-compras-con-lo-guardado.js';
import { P } from './ventas-y-cobros.soporte.js';

const SALIDAS = `/api/${P}/salidas-de-valores`;
const entorno = usarEntornoApi();
const c = new ComprasConLoGuardado(entorno);

beforeAll(() => c.preparar('ComprasGuardado'));

afterAll(() => {
  vi.useRealTimers();
});

describe('la salida nace con el pago', () => {
  it('baja lo entregado, queda ligada y la puente y Proveedores quedan en cero', async () => {
    const { pagoId, avisos } = await c.registrar();

    expect(avisos).toContain('Listo. Q1,120.00 bajaron del dinero guardado.');
    expect(await c.guardado()).toBe(8_880);
    expect(await salidaDe(pagoId)).toMatchObject({ fecha: c.hoy, efectivo: '1120.00', estado: 'vigente' });
    expect(await c.saldo('salidas_por_clasificar')).toBe(0);
    expect(await c.saldo('proveedores')).toBe(0);
  });

  it('esa salida no se anula desde Dinero guardado', async () => {
    const { pagoId } = await c.registrar();
    const [fila] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.salidas_de_valores where pago_de_compra_id = $1',
      [pagoId],
    );

    const anulada = await c.g.dueno.post(`${SALIDAS}/${fila!.id}/anular`, { motivo: 'Probar' });

    expect(anulada.cuerpo.error.codigo).toBe('salida_de_compra');
  });

  it('si no alcanza no queda ni la factura, y no dice cuánto hay', async () => {
    const antes = { documentos: await documentosGuardados(), guardado: await c.guardado() };

    const { cuerpo } = await c.enviar({ total: '56000.00' });

    expect(cuerpo.error.codigo).toBe('efectivo_guardado_insuficiente');
    expect(cuerpo.error.mensaje).toContain('No se guardó nada');
    expect(cuerpo.error.mensaje).not.toMatch(/\d/);
    expect({ documentos: await documentosGuardados(), guardado: await c.guardado() }).toEqual(antes);
  });

  it('de dos pagos a la vez contra un mismo saldo entra uno solo', async () => {
    await dejarGuardado(c.g, 1_000, c.hoy);

    const respuestas = await Promise.all([c.enviar({ total: '600.00' }), c.enviar({ total: '600.00' })]);

    const codigos = respuestas.map((r) => (r.estado === 201 ? 'entra' : r.cuerpo.error.codigo)).sort();
    expect(codigos).toEqual(['efectivo_guardado_insuficiente', 'entra']);
    expect(await c.guardado()).toBe(400);
    await cobrarDeContado(c.g, 9_000);
  });
});

describe('los permisos', () => {
  const persona = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, c.g.cuenta, {
      ...{ nombres, apellidos: 'Compras' },
      permisos: ['libro-de-compras.documentos.crear', 'libro-de-compras.documentos.ver', ...permisos],
    });

  it('sin el de sacar dinero guardado no se paga en efectivo, y «No sé todavía» sí entra', async () => {
    const digita = await persona('Diana', []);
    const antes = await documentosGuardados();

    const negado = await c.enviar({}, digita);

    expect(negado.cuerpo.error.codigo, JSON.stringify(negado.cuerpo)).toBe('sin_permiso_de_sacar_el_guardado');
    expect(await documentosGuardados()).toBe(antes);
    const despues = await c.enviar({ pago: { situacion: 'pagada', forma: 'por_aclarar' } }, digita);
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(201);
  });

  it('un movimiento del banco mandado a mano sin permiso se rechaza igual exista o no', async () => {
    const digita = await persona('Delia', []);
    const pago = { situacion: 'pagada', forma: 'banco', movimientoBancarioId: crypto.randomUUID() };

    const respuesta = await c.enviar({ pago }, digita);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('sin_permiso');
  });

  it('a soporte se le dice que no opera, no que le falta ajustar retenciones', async () => {
    await configurarEmpresa(c.g.cuenta, { esAgenteDeRetencionIsr: true });
    const { proveedorId } = await registrarProveedor(c.g.cuenta, 'Simplificado de soporte', {
      secciones: { 'libro-de-compras': { regimenIsr: 'opcional_simplificado' } },
    });
    const ajustado = c.compra({
      ...{ total: '11200.00', pago: null },
      cambios: {
        proveedorId,
        ajustesDeRetenciones: [{ regla: 'isr_opcional_simplificado', monto: '0', motivo: 'No aplica' }],
      },
    });

    const respuesta = await entorno.soporte.post(`${RUTA_DOCUMENTOS}/calcular`, ajustado);

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('superacceso_no_opera');
    await configurarEmpresa(c.g.cuenta);
  });
});

describe('las devoluciones en efectivo', () => {
  const devuelto = { respuesta: 'devuelto', devolucion: EFECTIVO };

  it('lo devuelto de una nota de crédito entra; quitarlo se rechaza si ya salió', async () => {
    const { id } = await c.registrar();
    const antes = await c.guardado();

    await bien(c.nota(id, '336.00', devuelto));

    const [entrada] = await entradaDe(id);
    expect(entrada).toMatchObject({ efectivo: '336.00', estado: 'vigente', fecha: c.hoy });
    expect(await c.guardado()).toBe(antes + 336);
    await dejarGuardado(c.g, 0, c.hoy);
    expect((await c.quitar(entrada!.pago)).cuerpo.error.codigo).toBe('devolucion_ya_gastada');
    await cobrarDeContado(c.g, 10_000);
    await bien(c.quitar(entrada!.pago));
    expect((await entradaDe(id))[0]).toMatchObject({ estado: 'anulado', anulacion: c.hoy });
    expect(await c.guardado()).toBe(10_000 - 336);
  });

  it('anular la factura con «Me lo devolvieron» mete todo lo entregado y deja la puente en cero', async () => {
    const antes = { guardado: await c.guardado(), puente: await c.saldo('salidas_por_clasificar') };
    const { id } = await c.registrar();

    await bien(c.g.dueno.post(`${RUTA_DOCUMENTOS}/${id}/anular`, anulacion(devuelto)));

    expect({ guardado: await c.guardado(), puente: await c.saldo('salidas_por_clasificar') }).toEqual(antes);
  });

  const anulacion = (dinero: Record<string, unknown>) => ({ causa: 'error_de_captura', motivo: 'Mal', dinero });

  it('anular con «Nunca se pagó» devuelve la salida', async () => {
    const antes = await c.guardado();
    const { id, pagoId } = await c.registrar();

    const cuerpo = await bien(
      c.g.dueno.post(`${RUTA_DOCUMENTOS}/${id}/anular`, anulacion({ respuesta: 'nunca_se_pago' })),
    );

    expect(cuerpo.avisos).toContain('Q1,120.00 vuelven al dinero guardado.');
    expect(await salidaDe(pagoId)).toMatchObject({ estado: 'anulado' });
    expect(await c.guardado()).toBe(antes);
  });
});
