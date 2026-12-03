import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearImagenPng } from './soporte/imagenes.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { MOVIMIENTOS, armarEscenarioDeCaja, cajaConTurno, type EscenarioDeCaja } from './soporte/escenario-de-caja.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCaja;
let turnoDeAna: string;
let turnoDeBeto: string;
let gala: EscenarioDeCaja['ana'];
let turnoDeGala: string;

const P = 'cuentas-por-cobrar';
const DE_GALA = [
  `${P}.cajas.ver`,
  `${P}.cajas.crear`,
  `${P}.turnos.ver`,
  `${P}.turnos.abrir`,
  `${P}.movimientos.ver`,
  `${P}.movimientos.confirmar`,
];

const boleta = async () =>
  (await e.ana.subirImagen('POST', `${MOVIMIENTOS}/comprobantes`, await crearImagenPng(80, 60))).cuerpo.archivoId;

const registrarDeAna = async (tipo: 'deposito' | 'traslado', monto: string) =>
  e.ana.post(MOVIMIENTOS, {
    turnoId: turnoDeAna,
    tipo,
    medioId: e.efectivo,
    monto,
    fotoArchivoId: tipo === 'deposito' ? await boleta() : null,
  });

beforeAll(async () => {
  e = await armarEscenarioDeCaja(entorno, 'Alcance del tránsito', 'propietarioalcancetransito');
  ({ turnoId: turnoDeAna } = await cajaConTurno(e.ana, 'Caja de Ana', '100.00'));
  ({ turnoId: turnoDeBeto } = await cajaConTurno(e.beto, 'Caja de Beto', '0.00'));
  // Un concepto de gasto con el nombre del reflejo, escrito sin tilde: no debe impedir los rechazos.
  await comoPropietario(
    `insert into cuentas_por_cobrar.conceptos_de_caja (empresa_id, nombre, tipo) values ($1, 'Efectivo en transito', 'gasto')`,
    [e.cuenta.empresaId],
  );
  gala = await crearUsuarioConPermisos(e.entorno, e.cuenta, { nombres: 'Gala', apellidos: 'Caja', permisos: DE_GALA });
  ({ turnoId: turnoDeGala } = await cajaConTurno(gala, 'Caja de Gala', '0.00'));
});

describe('el alcance de las cajas al resolver un tránsito (S-02)', () => {
  it('quien confirma y tiene turno en otra caja no confirma un depósito de una caja que no ve', async () => {
    const deposito = await registrarDeAna('deposito', '40.00');

    const intento = await gala.post(`${MOVIMIENTOS}/${deposito.cuerpo.id}/confirmar`, { turnoDestinoId: turnoDeGala });

    expect(intento.estado).toBe(404);
    const sigue = await e.ana.get(`${MOVIMIENTOS}/${deposito.cuerpo.id}`);
    expect(sigue.cuerpo.confirmacion).toBe('en_transito');
  });

  it('tampoco rechaza un depósito de una caja que no ve con el turno suyo', async () => {
    const deposito = await registrarDeAna('deposito', '41.00');

    const intento = await gala.post(`${MOVIMIENTOS}/${deposito.cuerpo.id}/rechazar`, { turnoDestinoId: turnoDeGala });

    expect(intento.estado).toBe(404);
  });

  it('el responsable del turno que recibe rechaza el traslado aunque no vea la caja de origen ni confirme', async () => {
    const traslado = await registrarDeAna('traslado', '3.00');

    const sinTurno = await e.beto.post(`${MOVIMIENTOS}/${traslado.cuerpo.id}/rechazar`);
    expect([403, 404]).toContain(sinTurno.estado);
    const ajeno = await e.beto.post(`${MOVIMIENTOS}/${traslado.cuerpo.id}/rechazar`, { turnoDestinoId: turnoDeAna });
    expect([403, 404]).toContain(ajeno.estado);
    const rechazado = await e.beto.post(`${MOVIMIENTOS}/${traslado.cuerpo.id}/rechazar`, {
      turnoDestinoId: turnoDeBeto,
    });

    expect(rechazado.cuerpo).toMatchObject({ confirmacion: 'rechazado' });
    const delTurno = await e.ana.get(`${MOVIMIENTOS}?turnoId=${turnoDeAna}&tipo=ingreso`);
    expect(delTurno.cuerpo).toContainEqual(
      expect.objectContaining({ movimientoRelacionadoId: traslado.cuerpo.id, monto: '3.00' }),
    );
  });
});

describe('el concepto «Efectivo en tránsito»', () => {
  it('sale aunque un concepto de gasto ya tenga ese nombre sin tilde, y no sirve en un ingreso manual', async () => {
    const traslado = await registrarDeAna('traslado', '4.00');

    const rechazado = await e.encargado.post(`${MOVIMIENTOS}/${traslado.cuerpo.id}/rechazar`);

    expect(rechazado.estado, JSON.stringify(rechazado.cuerpo)).toBe(200);
    const [reflejo] = await comoPropietario<{ id: string }>(
      `select id from cuentas_por_cobrar.conceptos_de_caja where empresa_id = $1 and tipo = 'ingreso' and nombre like 'Efectivo en tr%'`,
      [e.cuenta.empresaId],
    );
    const manual = await e.ana.post(MOVIMIENTOS, {
      turnoId: turnoDeAna,
      tipo: 'ingreso',
      medioId: e.efectivo,
      monto: '1.00',
      conceptoId: reflejo!.id,
    });
    expect(manual.cuerpo.error.codigo).toBe('movimiento_invalido');
  });
});
