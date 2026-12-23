import { expect } from 'vitest';
import { anularPartida } from './anulaciones-de-apertura.js';
import { agregarPartida, guardarSaldo, partida } from './apertura-por-api.js';
import type { EscenarioDePagos } from './cuentas-por-pagar-pagar.js';
import { consultar, haceDias, HOY } from './escenario-de-documentos.js';
import { crearCuentaSinSaldo } from './escenarios-de-apertura.js';
import { conceptoGeneral } from './escenarios-de-bancos.js';

export const RUTA_DE_LA_BANDEJA = '/api/cuentas-por-pagar/cheques-de-apertura-anulados';

/** La fecha del inverso de los cheques anulados de estas pruebas. */
export const FECHA_DEL_INVERSO = haceDias(10);

let numeroDeCheque = 500;

/** Un cheque de la carga inicial por `monto`, ya anulado (su inverso es del 10.º día anterior): queda pendiente en la bandeja. */
export async function chequeAnulado(e: EscenarioDePagos, monto = '500.00', beneficiario = 'Proveedor Uno') {
  const usuario = e.propietario();
  const cuentaId = await crearCuentaSinSaldo(usuario);
  expect((await guardarSaldo(usuario, cuentaId, '10000.00')).estado).toBe(200);
  numeroDeCheque += 1;
  const cargado = await agregarPartida(
    usuario,
    cuentaId,
    partida('cheque_en_circulacion', { numeroDeCheque, monto, beneficiario }),
  );
  expect(cargado.estado, JSON.stringify(cargado.cuerpo)).toBe(201);
  const movimientoId = cargado.cuerpo.partida.movimientoId as string;
  const anulada = await anularPartida(usuario, { cuentaId, movimientoId }, { fecha: FECHA_DEL_INVERSO });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  return { movimientoId, cuentaId, numeroDeCheque };
}

/** Una nota de débito de `monto` (sin origen) del día de hoy, posterior al corte: un pago sustituto posible. */
export async function notaDeDebito(e: EscenarioDePagos, monto = '500.00', beneficiario = 'Proveedor Uno') {
  const usuario = e.propietario();
  const creada = await usuario.post('/api/bancos/notas', {
    cuentaBancariaId: e.cuentaBancariaId,
    tipo: 'debito',
    fecha: HOY,
    monto,
    referencia: 'Pago de la factura',
    beneficiario,
    observaciones: null,
    conceptoId: await conceptoGeneral(usuario),
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

/** Un cheque emitido hoy en la chequera del escenario, sin imprimir ni origen: otro pago sustituto posible. */
export async function chequeEmitido(e: EscenarioDePagos, monto = '500.00') {
  const usuario = e.propietario();
  const siguiente = await usuario.get(`/api/bancos/cuentas-bancarias/${e.cuentaBancariaId}/siguiente-cheque`);
  const chequeId = siguiente.cuerpo.id as string;
  const emitido = await usuario.post(`/api/bancos/cheques/${chequeId}/emitir`, {
    fecha: HOY,
    monto,
    beneficiario: 'Proveedor Uno',
    noNegociable: true,
    conceptoId: await conceptoGeneral(usuario),
    referencia: null,
    observaciones: null,
  });
  expect(emitido.estado, JSON.stringify(emitido.cuerpo)).toBe(200);
  const [fila] = await consultar<{ movimiento_id: string }>(
    'select movimiento_id::text from bancos.cheques where id = $1',
    [chequeId],
  );
  return { chequeId, movimientoId: fila!.movimiento_id };
}

export const reconocer = (e: EscenarioDePagos, movimientoId: string, cuerpo: Record<string, unknown>) =>
  e.propietario().post(`${RUTA_DE_LA_BANDEJA}/${movimientoId}/reconocer`, cuerpo);

export const descartar = (e: EscenarioDePagos, movimientoId: string, cuerpo: Record<string, unknown>) =>
  e
    .propietario()
    .post(`${RUTA_DE_LA_BANDEJA}/${movimientoId}/descartar`, { motivo: 'Se revisó con el contador', ...cuerpo });

export const deshacer = (e: EscenarioDePagos, movimientoId: string, motivo = 'Se decidió mal') =>
  e.propietario().post(`${RUTA_DE_LA_BANDEJA}/${movimientoId}/deshacer`, { motivo });

export async function listar(e: EscenarioDePagos, estado: 'pendientes' | 'decididos') {
  const respuesta = await e.propietario().get(`${RUTA_DE_LA_BANDEJA}?estado=${estado}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { pendientes: Array<Record<string, any>>; decididas: Array<Record<string, any>> };
}

/** El cargo de una deuda reconocida tal como quedó en la base. */
export async function cargoEnBase(id: string) {
  const [fila] = await consultar<{
    origen: string;
    documento_id: string | null;
    total: string;
    retenciones: string;
    estado: string;
    vencimiento: string;
    fecha_emision: string;
    numero: string;
    tipo: string;
  }>(
    `select origen, documento_id::text, total::text, retenciones::text, estado, vencimiento::text,
            fecha_emision::text, numero, tipo from cuentas_por_pagar.documentos where id = $1`,
    [id],
  );
  return fila!;
}

/** El pago con que el movimiento quedó ligado (origen y concepto). */
export async function origenDelMovimiento(movimientoId: string) {
  const [fila] = await consultar<{
    modulo_de_origen: string | null;
    documento_de_origen_id: string | null;
    concepto: string;
  }>(
    `select m.modulo_de_origen, m.documento_de_origen_id::text, c.clave_de_sistema as concepto
       from bancos.movimientos m join bancos.conceptos c on c.id = m.concepto_id where m.id = $1`,
    [movimientoId],
  );
  return fila!;
}
