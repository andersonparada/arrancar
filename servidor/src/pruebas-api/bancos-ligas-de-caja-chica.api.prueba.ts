/**
 * Lo que Bancos ofrece de los cheques y notas de Caja chica (QA-R2): cada liga se compara con el rechazo real de «anular»,
 * y donde no hay liga se ofrece y se anula. También Cheques caducos con cheques de Caja chica y de Cuentas por liquidar.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { EscenarioDeComprobantes } from './soporte/caja-chica-comprobantes.js';
import { cambiosEnBase, movimientoDeBancos, RUTA_DE_FONDOS, sembrarVale } from './soporte/caja-chica-fondos.js';
import { conciliarElMovimiento, reponerBien } from './soporte/caja-chica-reposiciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeComprobantes;
let soloBancos: ClienteApi;

beforeAll(async () => {
  e = await EscenarioDeComprobantes.preparar(entorno, 'bancosligascaja');
  soloBancos = await crearUsuarioConPermisos(entorno, e.caja.cuenta, {
    nombres: 'Solo',
    apellidos: 'Bancos',
    permisos: ['bancos.cheques.ver', 'bancos.cheques.anular', 'bancos.notas.ver', 'bancos.notas.anular'],
  });
});

/** Cómo ofrece Bancos ese movimiento (cheque o nota) a ese usuario. */
async function ofrecido(movimientoId: string, cliente: ClienteApi = e.propietario()) {
  const { cheque_id } = await movimientoDeBancos(movimientoId);
  const ruta = cheque_id ? '/api/bancos/cheques' : '/api/bancos/notas';
  const respuesta = await cliente.get(ruta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const lista = (respuesta.cuerpo.elementos ?? respuesta.cuerpo) as Array<{ id: string }>;
  return lista.find(({ id }) => id === (cheque_id ?? movimientoId)) as any;
}

async function anular(movimientoId: string, cliente: ClienteApi = e.propietario()) {
  const { cheque_id } = await movimientoDeBancos(movimientoId);
  const ruta = cheque_id ? `/api/bancos/cheques/${cheque_id}` : `/api/bancos/notas/${movimientoId}`;
  return cliente.post(`${ruta}/anular`, { motivo: 'Desde Bancos' });
}

/** La liga dice ese caso, no se ofrece anular y el servidor rechaza con ese código. */
async function bloqueado(
  movimientoId: string,
  { caso, codigo }: { caso: string; codigo: string },
  cliente = e.propietario(),
) {
  const situacion = caso.includes('cobrad') ? 'cobrado' : 'vigente';
  expect(await ofrecido(movimientoId, cliente)).toMatchObject({
    puedeAnular: false,
    ligas: [{ modulo: 'caja-chica', clase: 'origen', situacion, caso, documentos: [] }],
  });
  const respuesta = await anular(movimientoId, cliente);
  expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe(codigo);
}

async function libre(movimientoId: string) {
  expect(await ofrecido(movimientoId)).toMatchObject({ puedeAnular: true, ligas: [] });
  const respuesta = await anular(movimientoId);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

const movimientosDe = async (fondoId: string) => (await cambiosEnBase(fondoId)).map((c) => c.movimiento_id!);

const mover = async (fondoId: string, que: 'aumentar' | 'disminuir', monto: string) => {
  const cuerpo = que === 'aumentar' ? { forma: 'cheque', chequeraId: e.caja.chequeraId, monto } : { monto };
  const respuesta = await e.propietario().post(`${RUTA_DE_FONDOS}/${fondoId}/${que}`, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
};

/** Un fondo de Q3,000.00 con un documento del libro repuesto con cheque; devuelve el movimiento de la reposición. */
async function fondoRepuesto(nombre: string) {
  const fondo = await e.abrirFondo(nombre, { monto: '3000.00' });
  const { documentoId } = await e.registrarEnElLibro({ referenciaDeDestino: fondo.id });
  const comprobante = (await e.delFondo(fondo.id)).elementos.find((c: any) => c.documentoDeCompraId === documentoId);
  const reposicion = await reponerBien(e, { fondoId: fondo.id, ids: [comprobante.id] });
  return { fondo, movimientoId: reposicion.movimientoId as string };
}

describe('se sigue ofreciendo «Anular» en lo que el servidor permite', () => {
  it('el aumento y la apertura de un fondo sin uso', async () => {
    const fondo = await e.abrirFondo('Sin uso', { monto: '400.00' });
    await mover(fondo.id, 'aumentar', '100.00');
    const [, aumento] = await movimientosDe(fondo.id);
    await libre(aumento!);

    const [apertura] = await movimientosDe(fondo.id);
    await libre(apertura!);
  });

  it('la reposición sin cobrar que el efectivo alcanza a cubrir', async () => {
    const { movimientoId } = await fondoRepuesto('Repuesto y libre');

    await libre(movimientoId);
  });
});

describe('cada caso que se bloquea, con su rechazo', () => {
  it('disminución', async () => {
    const fondo = await e.abrirFondo('Con disminución', { monto: '400.00' });
    await mover(fondo.id, 'disminuir', '100.00');

    await bloqueado((await movimientosDe(fondo.id))[1]!, {
      caso: 'fondo_disminucion',
      codigo: 'movimiento_de_caja_chica',
    });
  });

  it('apertura y aumento de un fondo usado', async () => {
    const fondo = await e.abrirFondo('Usado', { monto: '400.00' });
    await mover(fondo.id, 'aumentar', '100.00');
    await sembrarVale(fondo.id, e.caja.cuenta.empresaId, '50.00');

    for (const movimientoId of await movimientosDe(fondo.id)) {
      await bloqueado(movimientoId, { caso: 'fondo_usado', codigo: 'fondo_con_movimientos' });
    }
  });

  it('aumento que dejaría el fondo sin monto', async () => {
    const fondo = await e.abrirFondo('Sin saldo', { monto: '400.00' });
    await mover(fondo.id, 'aumentar', '500.00');
    await mover(fondo.id, 'disminuir', '600.00');

    await bloqueado((await movimientosDe(fondo.id))[1]!, {
      caso: 'fondo_aumento_sin_saldo',
      codigo: 'anulacion_deja_el_fondo_sin_monto',
    });
  });

  it('reposición cobrada', async () => {
    const { movimientoId } = await fondoRepuesto('Repuesto y cobrado');
    await conciliarElMovimiento(movimientoId);

    await bloqueado(movimientoId, { caso: 'reposicion_cobrada', codigo: 'reposicion_cobrada' });
  });

  it('apertura y aumento que el banco ya pagó, aunque el fondo no se haya usado (CC-COB)', async () => {
    const fondo = await e.abrirFondo('Entregas cobradas', { monto: '400.00' });
    await mover(fondo.id, 'aumentar', '100.00');
    const [apertura, aumento] = await movimientosDe(fondo.id);
    await conciliarElMovimiento(apertura!);
    await conciliarElMovimiento(aumento!);

    await bloqueado(apertura!, { caso: 'fondo_apertura_cobrada', codigo: 'apertura_cobrada' });
    await bloqueado(aumento!, { caso: 'fondo_aumento_cobrado', codigo: 'aumento_cobrado' });
    expect((await cambiosEnBase(fondo.id)).map((c) => c.estado)).toEqual(['vigente', 'vigente']);
  });

  it('la apertura cobrada tampoco se anula desde Caja chica, y la ficha no lo ofrece', async () => {
    const fondo = await e.abrirFondo('Apertura cobrada', { monto: '400.00' });
    const ficha = async () => (await e.propietario().get(`${RUTA_DE_FONDOS}/${fondo.id}`)).cuerpo;
    expect((await ficha()).puedeAnularApertura).toBe(true);
    await conciliarElMovimiento((await movimientosDe(fondo.id))[0]!);

    const respuesta = await e
      .propietario()
      .post(`${RUTA_DE_FONDOS}/${fondo.id}/anular-apertura`, { motivo: 'Me equivoqué' });

    expect(respuesta.cuerpo.error, JSON.stringify(respuesta.cuerpo)).toMatchObject({
      codigo: 'apertura_cobrada',
      mensaje: 'El banco ya pagó la apertura de este fondo: no se anula. Cierre el fondo y deposite el efectivo.',
    });
    expect(await ficha()).toMatchObject({ estado: 'abierto', puedeAnularApertura: false });
  });

  it('reposición que el efectivo no alcanza a cubrir', async () => {
    const { fondo, movimientoId } = await fondoRepuesto('Repuesto sin efectivo');
    await sembrarVale(fondo.id, e.caja.cuenta.empresaId, '2500.00');

    await bloqueado(movimientoId, { caso: 'reposicion_sin_efectivo', codigo: 'comprobantes_mayores_que_el_efectivo' });
  });

  it('todo lo de un fondo cerrado', async () => {
    const fondo = await e.abrirFondo('Cerrado', { monto: '400.00' });
    const cerrado = await e
      .propietario()
      .post(`${RUTA_DE_FONDOS}/${fondo.id}/cerrar`, { motivo: 'Ya no se necesita', referencia: 'BOL-9' });
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);

    const [apertura, cierre] = await movimientosDe(fondo.id);
    await bloqueado(apertura!, { caso: 'fondo_cerrado', codigo: 'fondo_no_disponible' });
    await bloqueado(cierre!, { caso: 'fondo_cerrado', codigo: 'movimiento_de_caja_chica' });
  });

  it('quien no tiene el fondo asignado solo sabe que no lo tiene, esté como esté', async () => {
    const usado = await e.abrirFondo('Ajeno y usado', { monto: '400.00' });
    await sembrarVale(usado.id, e.caja.cuenta.empresaId, '50.00');
    const { movimientoId: cobrado } = await fondoRepuesto('Ajeno y cobrado');
    await conciliarElMovimiento(cobrado);
    const libreAjeno = await e.abrirFondo('Ajeno sin uso', { monto: '400.00' });

    for (const movimientoId of [...(await movimientosDe(usado.id)), ...(await movimientosDe(libreAjeno.id))]) {
      await bloqueado(movimientoId, { caso: 'fondo_no_asignado', codigo: 'movimiento_de_caja_chica' }, soloBancos);
    }
    expect((await ofrecido(cobrado, soloBancos)).ligas).toEqual([
      { modulo: 'caja-chica', clase: 'origen', situacion: 'vigente', caso: 'fondo_no_asignado', documentos: [] },
    ]);
  });
});
