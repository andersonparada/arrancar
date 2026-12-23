/**
 * VCJ-8, puntos 22 y 30-d: un pago de dos recibos de un turno cerrado se devuelve una sola vez, por el total (un
 * contramovimiento por el movimiento de cada recibo), y la base no deja devolver otra vez ese dinero.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { autorizarVenta, P } from './ventas-y-cobros.soporte.js';
import {
  abrirTurno,
  cerrarTurno,
  deCien,
  nuevoCliente,
  PAGOS,
  prepararVcj8,
  vender,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioVcj8;
let turnoB: string;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'DevolucionUnica');
});

const DE_RECIBO = `(select id from cuentas_por_cobrar.movimientos_de_caja
    where empresa_id = $1 and tipo = 'devolucion' and movimiento_relacionado_id is not null limit 1)`;

const copiaDeLaDevolucion = (salto: number, cambios = '') => `insert into cuentas_por_cobrar.movimientos_de_caja
    select (jsonb_populate_record(m, jsonb_build_object('id', gen_random_uuid(), 'numero', m.numero + ${salto},
            'clave_de_idempotencia', null, 'hash_del_contenido', null${cambios}))).*
      from cuentas_por_cobrar.movimientos_de_caja m where m.id = ${DE_RECIBO}`;

const rechazoDe = async (sql: string) => {
  const error = await comoPropietario(sql, [e.cuenta.empresaId]).then(
    () => null,
    (causa: { constraint?: string; message: string }) => causa,
  );
  return error ? (error.constraint ?? error.message) : null;
};

/** Un pago de Q20.00 sobre dos deudas de distinta clase: dos recibos del mismo grupo. */
async function pagoConDosRecibos() {
  const clienteId = await nuevoCliente(e, 'Dos Clases Devueltas');
  await vender(e, deCien(e, '', { clienteId, condicion: 'credito' }));
  await comoPropietario(
    `insert into cuentas_por_cobrar.documentos
       (empresa_id, cuenta_id, origen, clase, tipo, cliente_id, numero, fecha_emision, vencimiento, total, saldo_al_inicio)
     values ($1, $2, 'saldo_inicial', 'cargo', 'factura', $3, 'F-88', $4, $4, 50, 50)`,
    [e.cuenta.empresaId, e.cuenta.cuentaId, clienteId, HOY],
  );
  const { cargos } = (await e.dueno.get(`${PAGOS}/clientes/${clienteId}/cargos`)).cuerpo;
  const pagado = await e.dueno.post(PAGOS, {
    ...{ turnoId: e.turnoId, clienteId, medioId: e.medios.efectivo, monto: '20.00' },
    aplicaciones: cargos.map(({ id }: { id: string }) => ({ cargoId: id, monto: '10.00' })),
    claveDeIdempotencia: crypto.randomUUID(),
  });
  expect(pagado.cuerpo.recibos, JSON.stringify(pagado.cuerpo)).toHaveLength(2);
  return pagado.cuerpo.recibos.map((recibo: { cobroId: string }) => recibo.cobroId) as [string, string];
}

describe('un pago con dos recibos de un turno cerrado', () => {
  it('se devuelve una sola vez, por el total, aunque se anule de nuevo desde el otro recibo', async () => {
    const [cobroId, otroId] = await pagoConDosRecibos();
    await cerrarTurno(e.turnoId);
    turnoB = await abrirTurno(e, '100.00');
    const autorizacionId = await autorizarVenta(e, {
      ...{ accion: 'anular_recibo', referencia: cobroId, montoEnCentavos: 2000 },
    });

    const anulado = await e.dueno.post(`${PAGOS}/${cobroId}/anular`, {
      ...{ motivo: 'Cliente', autorizacionId, turnoId: turnoB },
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(204);
    const repetido = await e.dueno.post(`${PAGOS}/${otroId}/anular`, {
      ...{ motivo: 'Otra vez', autorizacionId, turnoId: turnoB },
    });

    expect(repetido.cuerpo.error.codigo).toBe('recibo_ya_anulado');
    expect(
      await comoPropietario(
        `select count(*)::int devoluciones, count(distinct movimiento_relacionado_id)::int movimientos, sum(monto) total
           from cuentas_por_cobrar.movimientos_de_caja where turno_id = $1 and tipo = 'devolucion'`,
        [turnoB],
      ),
    ).toEqual([{ devoluciones: 2, movimientos: 2, total: '20.00' }]);
  });

  it('la base no deja otra devolución de ese dinero, sin estorbar lo que no es una devolución suya', async () => {
    expect(await rechazoDe(copiaDeLaDevolucion(600))).toBe('movimientos_de_caja_devolucion_de_recibo_unica');

    const sinEnlace = ", 'movimiento_relacionado_id', null, 'pago_de_venta_id', null";
    expect(await rechazoDe(copiaDeLaDevolucion(700, sinEnlace))).toBeNull();
    expect(await rechazoDe(copiaDeLaDevolucion(800, sinEnlace))).toBeNull();
    const concepto = await e.dueno.post(`/api/${P}/conceptos-de-caja`, {
      ...{ nombre: 'Traslado recibido', tipo: 'ingreso', activo: true },
    });
    // El ingreso de un traslado en otra caja lleva el mismo enlace.
    const ingreso = `, 'tipo', 'ingreso', 'concepto_id', '${concepto.cuerpo.id}'`;
    expect(await rechazoDe(copiaDeLaDevolucion(900, ingreso))).toBeNull();
  });
});
