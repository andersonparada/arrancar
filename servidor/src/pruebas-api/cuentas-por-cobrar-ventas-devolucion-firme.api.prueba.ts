/**
 * VCJ-8, segunda revisión: la devolución que nace al anular una venta o un recibo no se anula desde Caja, el turno
 * cerrado conserva su esperado, queda quién autorizó y aceptó, y la venta anulada dice qué pasó con cada pago.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { aceptarDevolucion } from './soporte/aceptar-devolucion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { autorizarVenta, P, TURNOS, VENTAS } from './ventas-y-cobros.soporte.js';
import {
  abrirTurno,
  anular,
  auditoria,
  cerrarTurno,
  crearPersona,
  darCaja,
  deCien,
  nuevoCliente,
  PAGOS,
  prepararVcj8,
  vender,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
const MOVIMIENTOS = `/api/${P}/movimientos`;
let e: EscenarioVcj8;
let anulador: Awaited<ReturnType<typeof crearPersona>>;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'DevolucionFirme');
  anulador = await crearPersona(entorno, e, {
    nombres: 'Anacleta',
    permisos: ['ventas.anular', 'ventas.anular-turno-cerrado', 'ventas.ver', 'cajas.ver'],
  });
  await darCaja(entorno, e, { usuarioId: anulador.id, cajaIds: [e.cajaId] });
});

const resumen = async (turnoId: string) => (await e.dueno.get(`${TURNOS}/${turnoId}/resumen`)).cuerpo;

const devolucionDe = async (turnoId: string) => {
  const [fila] = await comoPropietario<{ id: string; autorizacion_id: string | null }>(
    `select id, autorizacion_id from cuentas_por_cobrar.movimientos_de_caja where turno_id = $1 and tipo = 'devolucion'`,
    [turnoId],
  );
  return fila!;
};

const anularMovimiento = (id: string) => e.dueno.post(`${MOVIMIENTOS}/${id}/anular`, { motivo: 'Deshacer' });

describe('anular una venta en efectivo de un turno cerrado', () => {
  it('el turno cerrado conserva su esperado y la devolución no se anula desde Caja', async () => {
    await comoPropietario('update cuentas_por_cobrar.turnos set fondo_inicial = 200 where id = $1', [e.turnoId]);
    const venta = await vender(e, deCien(e));
    const antes = await resumen(e.turnoId);
    await cerrarTurno(e.turnoId);
    const turnoB = await abrirTurno(e, '200.00');
    const autorizacionDeDevolucionId = await aceptarDevolucion(anulador.cliente, {
      ...{ cajaId: e.cajaId, turnoId: turnoB, documentoId: venta.id, medioId: e.medios.efectivo },
      ...{ centavos: 10_000, usuario: e.usuarioDelDueno },
    });

    const anulada = await anular(e, venta, { cambios: { autorizacionDeDevolucionId }, solicita: anulador.cliente });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect((await resumen(turnoB)).efectivoEsperado).toBe('100.00');
    const devolucion = await devolucionDe(turnoB);
    // Quién aceptó queda en el movimiento.
    expect(devolucion.autorizacion_id).toBe(autorizacionDeDevolucionId);

    const rechazo = await anularMovimiento(devolucion.id);
    expect(rechazo.cuerpo.error.codigo).toBe('movimiento_no_se_anula');
    expect(rechazo.cuerpo.error.mensaje).toContain('nació al anular una venta o un recibo');
    expect((await resumen(turnoB)).efectivoEsperado).toBe('100.00');
    const [turnoNumero] = await comoPropietario<{ numero: number; anio: number }>(
      'select numero, anio_de_numero anio from cuentas_por_cobrar.turnos where id = $1',
      [turnoB],
    );
    expect(anulada.cuerpo.pagos).toEqual([
      expect.objectContaining({
        vigente: true,
        devuelto: expect.objectContaining({
          fecha: HOY,
          referencia: null,
          turno: { numero: turnoNumero!.numero, anioDeNumero: turnoNumero!.anio },
        }),
      }),
    ]);

    // Al reabrirlo, el turno cerrado espera lo mismo que antes de cerrarse.
    await cerrarTurno(turnoB);
    await comoPropietario(
      `update cuentas_por_cobrar.turnos set estado = 'abierto', cerrado_en = null, foto_de_cierre = null where id = $1`,
      [e.turnoId],
    );
    const reabierto = await resumen(e.turnoId);
    expect(reabierto).toMatchObject({ efectivoEsperado: '300.00', partidas: antes.partidas });
    expect(antes.efectivoEsperado).toBe('300.00');
  });

  it('de un turno abierto el pago se anula y dice en qué turno ya no cuenta; sin responsable ajeno no hay aceptación', async () => {
    const venta = await vender(e, deCien(e));

    const anulada = await anular(e, venta);

    expect(anulada.cuerpo.pagos).toEqual([
      expect.objectContaining({
        vigente: false,
        devuelto: null,
        turno: expect.objectContaining({ numero: expect.any(Number) }),
      }),
    ]);
  });
});

describe('quién autorizó la anulación', () => {
  const autorizacionesDe = (ventaId: string) =>
    comoPropietario<{ venta: string; cobro: string }>(
      `select v.autorizacion_de_anulacion_id venta, c.autorizacion_de_anulacion_id cobro
         from cuentas_por_cobrar.cobros c join cuentas_por_cobrar.ventas v on v.id = c.venta_id where v.id = $1`,
      [ventaId],
    );

  it('queda en todos los recibos de la venta anulada y en la auditoría de cada uno', async () => {
    const clienteId = await nuevoCliente(e, 'Dos Recibos');
    const venta = await vender(
      e,
      deCien(e, '', {
        clienteId,
        condicion: 'mixto',
        pagos: [
          { medioId: e.medios.efectivo, monto: '20.00' },
          { medioId: e.medios.tarjeta, monto: '30.00', referencia: 'T-1' },
        ],
      }),
    );

    const anulada = await anular(e, venta, { cambios: { devolucion: { referencia: 'R-9' } } });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const filas = await autorizacionesDe(venta.id);
    expect(filas).toHaveLength(2);
    expect(filas.every((fila) => fila.cobro !== null && fila.cobro === fila.venta)).toBe(true);
    for (const recibo of venta.recibos as { cobroId: string }[]) {
      const [rastro] = await auditoria(recibo.cobroId);
      expect(rastro!.anterior.autorizacionId).toBe(filas[0]!.venta);
    }
    // La referencia describe lo que no era efectivo: en un turno abierto no se devuelve nada.
    expect(
      await comoPropietario(
        'select 1 from cuentas_por_cobrar.pagos_de_venta where venta_id = $1 and referencia_de_devolucion is not null',
        [venta.id],
      ),
    ).toEqual([]);
  });

  it('queda en el recibo del pago en caja, y su devolución tampoco se anula desde Caja', async () => {
    const clienteId = await nuevoCliente(e, 'Abono Anulado');
    await vender(e, deCien(e, '', { clienteId, condicion: 'credito' }));
    const turnoA = await abrirSiHaceFalta();
    const deuda = (await e.dueno.get(`${PAGOS}/clientes/${clienteId}/cargos`)).cuerpo;
    const pagado = await e.dueno.post(PAGOS, {
      ...{ turnoId: turnoA, clienteId, medioId: e.medios.efectivo, monto: '10.00' },
      aplicaciones: [{ cargoId: deuda.cargos[0].id, monto: '10.00' }],
      claveDeIdempotencia: crypto.randomUUID(),
    });
    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
    const cobroId = pagado.cuerpo.recibos[0].cobroId as string;
    await cerrarTurno(turnoA);
    const turnoB = await abrirTurno(e, '100.00');
    const autorizacionId = await autorizarVenta(e, {
      accion: 'anular_recibo',
      referencia: cobroId,
      montoEnCentavos: 1000,
    });

    const anulado = await e.dueno.post(`${PAGOS}/${cobroId}/anular`, {
      motivo: 'Cliente',
      autorizacionId,
      turnoId: turnoB,
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(204);
    const [cobro] = await comoPropietario<{ autorizacion: string }>(
      'select autorizacion_de_anulacion_id autorizacion from cuentas_por_cobrar.cobros where id = $1',
      [cobroId],
    );
    expect(cobro!.autorizacion).toBe(autorizacionId);
    expect((await anularMovimiento((await devolucionDe(turnoB)).id)).cuerpo.error.codigo).toBe(
      'movimiento_no_se_anula',
    );
  });
});

async function abrirSiHaceFalta(): Promise<string> {
  const [abierto] = await comoPropietario<{ id: string }>(
    `select id from cuentas_por_cobrar.turnos where caja_id = $1 and estado = 'abierto'`,
    [e.cajaId],
  );
  return abierto?.id ?? abrirTurno(e, '100.00');
}

describe('la venta anulada', () => {
  it('sin pagos solo dice que se anuló', async () => {
    const clienteId = await nuevoCliente(e, 'Sin Pagos');
    await abrirSiHaceFalta();
    const venta = await vender(e, deCien(e, '', { clienteId, condicion: 'credito' }));

    expect((await anular(e, venta)).cuerpo).toMatchObject({
      estado: 'anulada',
      pagos: [],
      motivoDeAnulacion: 'Error de registro',
    });
    expect((await e.dueno.get(`${VENTAS}/${venta.id}`)).cuerpo.fechaDeAnulacion).toBe(HOY);
  });
});
