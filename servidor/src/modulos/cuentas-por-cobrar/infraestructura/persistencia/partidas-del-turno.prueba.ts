/**
 * Prueba de integración contra PostgreSQL: lo que entra y sale de un turno (pagos de ventas y movimientos de caja),
 * agrupado por origen y medio, que es la entrada de la ecuación del turno (§5.2).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bd, grupoConexiones } from '../../../core/base-datos/conexion.js';
import { UnidadDeTrabajoPostgres } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { esperadoDelTurno } from '../../dominio/esperado-del-turno.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { PartidasDelTurnoDrizzle } from './partidas-del-turno.drizzle.js';
import {
  armarEscenario,
  comoPropietario,
  contextoDe,
  insertarVenta,
  limpiarEscenario,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';

let e: Escenario;
let medioCheque: string;
let medioTarjeta: string;

const contexto = () => contextoDe(e, e.usuarioA, ['cuentas-por-cobrar.cajas']);
const partidasDelTurno = () =>
  new UnidadDeTrabajoPostgres(bd).ejecutar(contexto(), () => new PartidasDelTurnoDrizzle().de(e.turnoId));

beforeAll(async () => {
  e = await armarEscenario('partidasturnoprueba');
  const medios = await enTransaccionSegura(contexto(), (tx) =>
    tx
      .insert(mediosDePago)
      .values([
        { empresaId: e.empresaId, nombre: 'Cheque', claveDeSistema: 'cheque' },
        { empresaId: e.empresaId, nombre: 'Tarjeta', claveDeSistema: 'tarjeta' },
      ])
      .returning(),
  );
  [medioCheque, medioTarjeta] = [medios[0]!.id, medios[1]!.id];
  const [venta] = await insertarVenta(e, ventaDeControl(e, { numero: 1, numeroImpreso: 'CV-000001' }));
  const pago = (medioId: string, monto: string, vigente = true) => ({
    empresaId: e.empresaId,
    ventaId: venta!.id,
    cajaId: e.cajaId,
    turnoId: e.turnoId,
    claseDeCaja: 'con_turno' as const,
    medioId,
    monto,
    vigente,
  });
  await enTransaccionSegura(contexto(), (tx) =>
    tx
      .insert(pagosDeVenta)
      .values([
        pago(e.medioId, '100.00'),
        pago(e.medioId, '40.00'),
        pago(e.medioId, '999.00', false),
        pago(medioCheque, '60.00'),
        pago(medioTarjeta, '70.00'),
      ]),
  );
  await sembrarMovimientos();
});

/** Un ingreso, un retiro y un depósito en tránsito, todos vigentes y de efectivo. */
async function sembrarMovimientos(): Promise<void> {
  const [concepto] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.conceptos_de_caja (empresa_id, nombre, tipo) values ($1, 'Aporte', 'ingreso') returning id`,
    [e.empresaId],
  );
  const base = { empresaId: e.empresaId, turnoId: e.turnoId, cajaId: e.cajaId, anioDeNumero: 0, medioId: e.medioId };
  await enTransaccionSegura(contexto(), (tx) =>
    tx.insert(movimientosDeCaja).values([
      { ...base, numero: 1, tipo: 'ingreso', confirmacion: 'no_aplica', monto: '25.00', conceptoId: concepto!.id },
      { ...base, numero: 2, tipo: 'retiro', confirmacion: 'no_aplica', monto: '10.00' },
      { ...base, numero: 3, tipo: 'deposito', confirmacion: 'en_transito', monto: '30.00' },
      {
        ...base,
        numero: 4,
        tipo: 'retiro',
        confirmacion: 'no_aplica',
        monto: '999.00',
        estado: 'anulada',
        anuladoEn: new Date(),
        anuladoPor: e.usuarioA,
        motivoDeAnulacion: 'Error',
      },
    ]),
  );
}

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

describe('PartidasDelTurnoDrizzle', () => {
  it('agrupa los pagos vigentes por medio y los movimientos por tipo, y deja fuera los pagos anulados', async () => {
    const partidas = await partidasDelTurno();

    const resumen = Object.fromEntries(partidas.map((p) => [`${p.origen}:${p.clase}`, p.montoEnCentavos]));
    expect(resumen).toEqual({
      'pago_de_venta:efectivo': 14000,
      'pago_de_venta:cheque': 6000,
      'pago_de_venta:otro': 7000,
      'ingreso:efectivo': 2500,
      'retiro:efectivo': 1000,
      'deposito:efectivo': 3000,
    });
  });

  it('con ellas, lo esperado cuadra con la ecuación del turno', async () => {
    const esperado = esperadoDelTurno(0, await partidasDelTurno());

    expect(esperado).toMatchObject({ efectivoEnCentavos: 14000 + 2500 - 1000 - 3000, chequesEnCentavos: 6000 });
    expect(esperado.otrosMedios).toEqual([{ medioId: medioTarjeta, esperadoEnCentavos: 7000 }]);
  });
});
