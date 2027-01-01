import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  darCuentaBancaria,
  planillaAprobada,
  fijarTopeDeRetiros,
} from './planilla-pagos.soporte.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

/** PL-9: los eventos de pagos y retiros salen en la misma transacción y Bancos no cambia lo que Planilla respalda. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let supervisor: ClienteApi;
let custodioId: string;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Eventos de pagos',
    usuario: 'propietarioeventospagos',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  escenario = await prepararPlanilla(cuenta);
  await darCuentaBancaria(cuenta, escenario.trabajadorId);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De eventos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  supervisor = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Supervisor',
    apellidos: 'De eventos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.pagos.pagar', 'planilla.pagos.anular'],
  });
  custodioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const nuevaPlanilla = () => planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });

const eventosDe = async (campo: 'pagoId' | 'retiroId', id: string) =>
  (
    await comoPropietario<{ nombre: string }>(
      `select nombre from core.registro_de_eventos where datos->>'${campo}' = $1 order by numero`,
      [id],
    )
  ).map((fila) => fila.nombre);

async function abrirRetiro(forma: 'cheque' | 'nota_de_debito') {
  const { cuentaBancariaId, chequeraId } = await cuentaConChequera(
    cuenta.propietario,
    `Eventos ${semana}-${Math.random()}`,
    '50000.00',
  );
  const destino =
    forma === 'cheque' ? { chequeraId } : { cuentaBancariaId, referencia: `B-${Math.round(Math.random() * 1e6)}` };
  const respuesta = await cuenta.propietario.post(RUTA_DE_RETIROS, {
    forma,
    monto: '3000.00',
    custodioUsuarioId: custodioId,
    ...destino,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string; movimientoId: string };
}

describe('los eventos de pagos y retiros', () => {
  it('un pago por transferencia y su anulación quedan en el registro de eventos', async () => {
    const { reciboId } = await nuevaPlanilla();
    const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, `Pago ${Math.random()}`, '50000.00');
    const pago = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/transferencia`, {
      reciboIds: [reciboId],
      cuentaBancariaId,
    });
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);

    const anulado = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${pago.cuerpo.id}/anular`, {
      motivo: 'Cuenta equivocada',
    });

    expect(anulado.estado).toBe(200);
    expect(await eventosDe('pagoId', pago.cuerpo.id)).toEqual(['planilla.pago_registrado', 'planilla.pago_anulado']);
  });

  it('abrir, repartir y liquidar un retiro, y abrir y anular otro, dejan sus eventos', async () => {
    const { reciboId } = await nuevaPlanilla();
    const retiro = await abrirRetiro('cheque');
    const reparto = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.id}/repartir`, {
      reciboIds: [reciboId],
    });
    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);
    await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${reparto.cuerpo.id}/entregas`, {
      entregas: [{ reciboId, constancia: 'firma' }],
    });
    const neto = Number((await cuenta.propietario.get(`${RUTA_DE_PAGOS}/${reparto.cuerpo.id}`)).cuerpo.monto);
    const liquidado = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, {
      devuelto: (3000 - neto).toFixed(2),
      faltante: '0.00',
    });
    const otro = await abrirRetiro('nota_de_debito');
    const anulado = await supervisor.post(`${RUTA_DE_RETIROS}/${otro.id}/anular`, {
      motivo: 'El retiro se hizo por error',
    });

    expect(liquidado.estado, JSON.stringify(liquidado.cuerpo)).toBe(200);
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await eventosDe('retiroId', retiro.id)).toEqual([
      'planilla.retiro_abierto',
      'planilla.pago_registrado',
      'planilla.retiro_liquidado',
    ]);
    expect(await eventosDe('retiroId', otro.id)).toEqual(['planilla.retiro_abierto', 'planilla.retiro_anulado']);
  });

  it('el evento de liquidación lleva el destino del faltante decidido', async () => {
    const { reciboId } = await nuevaPlanilla();
    const retiro = await abrirRetiro('cheque');
    const reparto = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.id}/repartir`, {
      reciboIds: [reciboId],
    });
    await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${reparto.cuerpo.id}/entregas`, {
      entregas: [{ reciboId, constancia: 'firma' }],
    });
    const neto = Number((await cuenta.propietario.get(`${RUTA_DE_PAGOS}/${reparto.cuerpo.id}`)).cuerpo.monto);

    const liquidado = await supervisor.post(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, {
      devuelto: '0.00',
      faltante: (3000 - neto).toFixed(2),
      motivoDeFaltante: 'Se perdió el sobre con el efectivo',
      destinoDelFaltante: 'cuenta_por_cobrar_al_custodio',
      custodioTerceroId: await crearTerceroDePrueba(cuenta.propietario, 'Custodio de la finca'),
    });

    expect(liquidado.estado, JSON.stringify(liquidado.cuerpo)).toBe(200);
    const [evento] = await comoPropietario<{ datos: { destinoDelFaltante: string | null } }>(
      `select datos from core.registro_de_eventos where nombre = 'planilla.retiro_liquidado' and datos->>'retiroId' = $1`,
      [retiro.id],
    );
    expect(evento?.datos.destinoDelFaltante).toBe('cuenta_por_cobrar_al_custodio');
  });
});

describe('lo que Bancos no puede cambiar de un pago o un retiro vigente', () => {
  it('rechaza anular la nota de un pago vigente y la nota de un retiro, y nada cambia', async () => {
    const { reciboId } = await nuevaPlanilla();
    const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, `Aviso ${Math.random()}`, '50000.00');
    const pago = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/transferencia`, {
      reciboIds: [reciboId],
      cuentaBancariaId,
    });
    const retiro = await abrirRetiro('nota_de_debito');
    const anular = { motivo: 'Intento desde Bancos', fecha: hoyEnGuatemala() };

    const notaDelPago = await cuenta.propietario.post(`/api/bancos/notas/${pago.cuerpo.movimientoId}/anular`, anular);
    const nota = await cuenta.propietario.post(`/api/bancos/notas/${retiro.movimientoId}/anular`, anular);

    for (const respuesta of [notaDelPago, nota]) {
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
      expect(respuesta.cuerpo.error.codigo).toBe('movimiento_de_planilla');
    }
    expect((await cuenta.propietario.get(`${RUTA_DE_PAGOS}/${pago.cuerpo.id}`)).cuerpo.estado).toBe('vigente');
    expect((await cuenta.propietario.get(`${RUTA_DE_RETIROS}/${retiro.id}`)).cuerpo.estado).toBe('abierto');
  });

  it('el aviso lo rechaza también al llegar por el mediador, y no toca otros movimientos', async () => {
    const retiro = await abrirRetiro('nota_de_debito');
    const operador = await operadorDeLaCuenta(cuenta);
    const aviso = (movimientoId: string) => ({
      movimientoId,
      moduloDeOrigen: 'planilla',
      documentoDeOrigenId: retiro.id,
      cambio: 'anular' as const,
      formaDeAnulacion: 'sin_inverso' as const,
      motivo: 'Prueba',
      fecha: null,
    });

    await expect(
      mediador.avisar(operador, 'bancos.movimiento_por_cambiar', aviso(retiro.movimientoId)),
    ).rejects.toMatchObject({
      codigo: 'movimiento_de_planilla',
    });
    await mediador.avisar(operador, 'bancos.movimiento_por_cambiar', aviso(crypto.randomUUID()));
  });
});
