/**
 * LC-DP-9: corregir y aclarar, las cajas de turno, las fechas de la salida, la nota de crédito a la vez que un pago y la
 * empresa sin dinero guardado. Cada bloque parte de lo que dejó el anterior.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { conCandado, esperarBloqueadas } from './soporte/carrera-del-alta.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijar } from './soporte/cuentas-por-cobrar-funciones.js';
import {
  configurarEmpresa,
  nitValido,
  registrarProveedor,
  RUTA_DOCUMENTOS,
} from './soporte/escenario-de-documentos.js';
import { guardadoAl } from './soporte/escenario-de-dinero-guardado.js';
import {
  bien,
  ComprasConLoGuardado,
  conceptoDeGasto,
  EFECTIVO,
  entradaDe,
  PAGOS,
  salidaDe,
  PAGADA,
} from './soporte/escenario-de-compras-con-lo-guardado.js';
import { P } from './ventas-y-cobros.soporte.js';

const CONTEOS = `/api/${P}/conteos-de-valores`;
const entorno = usarEntornoApi();
const c = new ComprasConLoGuardado(entorno);

beforeAll(() => c.preparar('FechasGuardado'));

afterAll(() => {
  vi.useRealTimers();
});

describe('corregir y aclarar', () => {
  it('pasar de efectivo a «El dueño» devuelve el dinero; aclarar a efectivo lo vuelve a sacar', async () => {
    const antes = await c.guardado();
    const { pagoId } = await c.registrar();

    const datos = { forma: 'por_aclarar' };
    const corregido = await bien(c.g.dueno.post(`${PAGOS}/${pagoId}/corregir`, { datos, motivo: 'No sé' }));

    expect(await c.guardado()).toBe(antes);
    const aclarado = await bien(c.g.dueno.post(`${PAGOS}/${corregido.pagoId}/aclarar`, EFECTIVO));
    expect(await salidaDe(aclarado.pagoId)).toMatchObject({ estado: 'vigente' });
    expect(await c.guardado()).toBe(antes - 1_120);
  });

  it('un pago anotado a mano pide confirmar que esa salida ya se anuló', async () => {
    const { pagoId } = await c.registrar();
    await comoPropietario(
      'update libro_de_compras.pagos_de_documentos set con_movimiento_guardado = false where id = $1',
      [pagoId],
    );
    const pedido = { datos: EFECTIVO, motivo: 'Pasarlo a la salida sola' };

    const sinConfirmar = await c.g.dueno.post(`${PAGOS}/${pagoId}/corregir`, pedido);

    expect(sinConfirmar.cuerpo.error.codigo).toBe('falta_confirmar_la_salida_a_mano');
    await bien(c.g.dueno.post(`${PAGOS}/${pagoId}/corregir`, { ...pedido, salidaAManoAnulada: true }));
  });
});

describe('con cajas de turno además del dinero guardado', () => {
  it('hay que decir de dónde salió; de un turno no nace salida', async () => {
    await fijar(c.g.cuenta.empresaId, 'caja = true');
    const antes = await c.guardado();

    expect((await c.enviar()).cuerpo.error.codigo).toBe('falta_de_donde_salio');
    const { pagoId, avisos } = await c.registrar({ pago: { ...PAGADA, origenDelEfectivo: 'turno' } });

    expect(avisos).toContain('Anótelo también en ese turno.');
    expect(await salidaDe(pagoId)).toBeUndefined();
    expect(await c.guardado()).toBe(antes);
    await fijar(c.g.cuenta.empresaId, 'caja = false');
  });
});

describe('las fechas', () => {
  const guardadoEl = async (fecha: string) => Number((await guardadoAl(c.g, fecha)).efectivo);
  const corregir = (pagoId: string, fecha: string) =>
    c.g.dueno.post(`${PAGOS}/${pagoId}/corregir`, { datos: { ...EFECTIVO, fecha }, motivo: 'Era otro día' });

  it('lo pagado el día del conteo o antes queda con su día; la salida de un día contado, con hoy', async () => {
    await c.irA('2027-01-12');
    const conteo = await bien(c.g.dueno.post(CONTEOS, { efectivo: (await c.guardado()).toFixed(2) }));
    expect(conteo.id).toBeDefined();
    await c.irA('2027-01-15');

    const delOnce = await c.registrar({ fecha: '2027-01-11' });
    const delDoce = await c.registrar({ fecha: '2027-01-12' });

    expect(await salidaDe(delOnce.pagoId)).toMatchObject({ fecha: '2027-01-15' });
    expect(delOnce.avisos).toContain(
      'El dinero de ese día ya se contó. La factura queda pagada el 11 de enero y la salida, con fecha de hoy.',
    );
    expect(await salidaDe(delDoce.pagoId)).toMatchObject({ fecha: '2027-01-12' });
    await bien(c.quitar(delDoce.pagoId));
    expect(await salidaDe(delDoce.pagoId)).toMatchObject({ anulacion: '2027-01-15' });
    const delCatorce = await c.registrar({ fecha: '2027-01-14' });
    await bien(c.quitar(delCatorce.pagoId));
    expect(await salidaDe(delCatorce.pagoId)).toMatchObject({ anulacion: '2027-01-14' });
  });

  it('corregir un pago ya contado mueve las dos fechas a hoy: el dinero no sale dos veces', async () => {
    const antes = { el13: await guardadoEl('2027-01-13'), el14: await guardadoEl('2027-01-14') };
    const { pagoId } = await c.registrar({ fecha: '2027-01-12' });

    const corregido = await bien(corregir(pagoId, '2027-01-13'));

    expect(await salidaDe(pagoId)).toMatchObject({ fecha: '2027-01-12', anulacion: '2027-01-15' });
    expect(await salidaDe(corregido.pagoId)).toMatchObject({ fecha: '2027-01-15', estado: 'vigente' });
    expect(corregido.avisos.join(' ')).toContain(
      'La factura queda pagada el 13 de enero y la salida, con fecha de hoy.',
    );
    expect({ el13: await guardadoEl('2027-01-13'), el14: await guardadoEl('2027-01-14') }).toEqual({
      el13: antes.el13 - 1_120,
      el14: antes.el14 - 1_120,
    });
    await bien(c.quitar(corregido.pagoId));
  });

  it('corregir sin decir el día toma el de la factura: las dos fechas siguen yendo juntas', async () => {
    const antes = { el13: await guardadoEl('2027-01-13'), el14: await guardadoEl('2027-01-14') };
    const { pagoId } = await c.registrar({ fecha: '2027-01-12' });

    const corregido = await bien(c.g.dueno.post(`${PAGOS}/${pagoId}/corregir`, { datos: EFECTIVO, motivo: 'Mal' }));

    expect(await salidaDe(pagoId)).toMatchObject({ anulacion: '2027-01-15' });
    expect(await salidaDe(corregido.pagoId)).toMatchObject({ fecha: '2027-01-15', estado: 'vigente' });
    expect({ el13: await guardadoEl('2027-01-13'), el14: await guardadoEl('2027-01-14') }).toEqual({
      el13: antes.el13 - 1_120,
      el14: antes.el14 - 1_120,
    });
    await bien(c.quitar(corregido.pagoId));
  });

  it('sin conteo desde la menor, cada una lleva su fecha', async () => {
    const { pagoId } = await c.registrar({ fecha: '2027-01-14' });

    const corregido = await bien(corregir(pagoId, '2027-01-13'));

    expect(await salidaDe(pagoId)).toMatchObject({ anulacion: '2027-01-14' });
    expect(await salidaDe(corregido.pagoId)).toMatchObject({ fecha: '2027-01-13' });
    await bien(c.quitar(corregido.pagoId));
  });

  it('corregir una devolución ya contada tampoco la mete dos veces', async () => {
    const { id } = await c.registrar({ fecha: '2027-01-12' });
    const devolucion = { ...EFECTIVO, fecha: '2027-01-12' };
    await bien(c.nota(id, '336.00', { respuesta: 'devuelto', devolucion }));
    const [entrada] = await entradaDe(id);
    const el14 = await guardadoEl('2027-01-14');

    await bien(corregir(entrada!.pago, '2027-01-13'));

    const entradas = await entradaDe(id);
    expect(entradas.map(({ fecha, anulacion }) => [fecha, anulacion]).sort()).toEqual([
      ['2027-01-12', '2027-01-15'],
      ['2027-01-15', null],
    ]);
    expect(await guardadoEl('2027-01-14')).toBe(el14);
  });

  it('con enero cerrado el pago queda en enero y la salida, en febrero, con la puente en cero', async () => {
    await c.irA('2027-02-05');
    await comoPropietario(
      `insert into contabilidad.periodos (empresa_id, ejercicio, mes, desde, hasta)
       values ($1, 2027, 1, '2027-01-01', '2027-01-31') on conflict do nothing`,
      [c.g.cuenta.empresaId],
    );
    await comoPropietario(
      `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now()
        where empresa_id = $1 and ejercicio = 2027 and mes = 1`,
      [c.g.cuenta.empresaId],
    );

    const { pagoId, avisos } = await c.registrar({ fecha: '2027-01-29' });

    expect(await salidaDe(pagoId)).toMatchObject({ fecha: '2027-02-05' });
    expect(avisos.join(' ')).toContain('La factura queda pagada el 29 de enero y la salida, con fecha de hoy.');
  });
});

describe('la nota de crédito y el pago a la vez', () => {
  it('anular la nota espera el pago de su factura y entonces se rechaza', async () => {
    const { id } = await c.registrar({ pago: { situacion: 'pendiente' } });
    const creada = await bien(c.nota(id, '112.00', { respuesta: 'pendiente' }));
    const [pago, baja] = await conCandado(
      `select 1 from libro_de_compras.documentos where id = '${id}' for update`,
      async (soltar) => {
        const pagando = c.g.dueno.post(`${RUTA_DOCUMENTOS}/${id}/pagos`, EFECTIVO);
        await esperarBloqueadas(1);
        const anulando = c.g.dueno.post(`${RUTA_DOCUMENTOS}/${creada.documento.id}/anular`, {
          ...{ causa: 'error_de_captura', motivo: 'Mal' },
        });
        await esperarBloqueadas(2);
        await soltar();
        return Promise.all([pagando, anulando]);
      },
    );

    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBeLessThan(300);
    expect(baja.cuerpo.error?.codigo, JSON.stringify(baja.cuerpo)).toBe('quite_primero_el_pago');
  });
});

describe('otra empresa de la cuenta que no lleva dinero guardado', () => {
  it('paga en efectivo sin salida y sin rechazo', async () => {
    const nueva = await bien(c.g.dueno.post('/api/empresas', { nombre: 'Sin ventas' }));
    await bien(c.g.dueno.put('/api/sesion/empresa-activa', { empresaId: nueva.id }));
    await configurarEmpresa({ ...c.g.cuenta, empresaId: nueva.id });
    const conceptoId = await conceptoDeGasto(c.g.dueno);
    const proveedor = await registrarProveedor({ ...c.g.cuenta, empresaId: nueva.id }, 'Ferretería Nueva');
    c.e = { ...c.e, ...proveedor, conceptoId };
    await c.encenderComprasPagadas(nueva.id);

    const { pagoId } = await c.registrar({ cambios: { nitEmisor: nitValido('3000001') } });

    expect(await salidaDe(pagoId)).toBeUndefined();
  });
});
