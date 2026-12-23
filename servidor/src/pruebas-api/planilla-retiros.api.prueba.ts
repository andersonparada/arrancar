import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { esperarLigaDeOrigen } from './soporte/ligas-de-bancos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditoriaDe, cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  estadoDe,
  planillaAprobada,
  fijarTopeDeRetiros,
} from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let otroPagador: ClienteApi;
let supervisor: ClienteApi;
let custodioId: string;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Retiros',
    usuario: 'propietarioretiros',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De retiros',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  otroPagador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Otro',
    apellidos: 'Pagador',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.pagos.ver', 'planilla.pagos.pagar'],
  });
  supervisor = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Supervisor',
    apellidos: 'De retiros',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.pagos.pagar', 'planilla.pagos.anular'],
  });
  custodioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const nuevaPlanilla = () => planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });
const quetzales = (centavos: number) => (centavos / 100).toFixed(2);

/** Abre un retiro de Q 3,000.00 con cheque, a nombre del propietario como custodio. */
async function abrirRetiro(forma: 'cheque' | 'nota_de_debito' = 'cheque') {
  const { cuentaBancariaId, chequeraId } = await cuentaConChequera(
    cuenta.propietario,
    `Retiros ${semana}-${Math.random()}`,
    '50000.00',
  );
  const cuerpo =
    forma === 'cheque'
      ? { forma, chequeraId, monto: '3000.00', custodioUsuarioId: custodioId }
      : { forma, cuentaBancariaId, monto: '3000.00', custodioUsuarioId: custodioId, referencia: 'B-100' };
  const respuesta = await cuenta.propietario.post(RUTA_DE_RETIROS, cuerpo);
  expect(respuesta.estado).toBe(201);
  return respuesta.cuerpo as { id: string; estado: string; disponible: string; monto: string; movimientoId: string };
}

const repartir = (retiroId: string, reciboId: string) =>
  cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiroId}/repartir`, { reciboIds: [reciboId] });

const entregar = (pagoId: string, reciboId: string, cliente: ClienteApi = cuenta.propietario) =>
  cliente.post(`${RUTA_DE_PAGOS}/${pagoId}/entregas`, { entregas: [{ reciboId, constancia: 'firma' }] });

/** QA-R2: ni el cheque del retiro liquidado ni el depósito de su sobrante, y Bancos lo dice. */
async function liquidadoNoSeAnula(retiro: { id: string; movimientoId: string }): Promise<void> {
  const [fila] = await comoPropietario<{ deposito: string }>(
    'select movimiento_de_deposito_id as deposito from planilla.retiros_de_efectivo where id = $1',
    [retiro.id],
  );
  for (const movimiento of [retiro.movimientoId, fila!.deposito]) {
    const caso = { modulo: 'planilla', caso: 'retiro_de_planilla_liquidado' };
    await esperarLigaDeOrigen(cuenta.propietario, movimiento, caso);
  }
  const rechazo = await supervisor.post(`${RUTA_DE_RETIROS}/${retiro.id}/anular`, { motivo: 'Ya estaba liquidado' });
  expect(rechazo.cuerpo.error.codigo).toBe('retiro_no_abierto');
}

describe('retiros de efectivo para pagar sueldos', () => {
  it('abre, reparte, entrega y liquida con devolución del sobrante', async () => {
    const { planillaId, reciboId, netoCentavos } = await nuevaPlanilla();
    const retiro = await abrirRetiro();
    expect(retiro).toMatchObject({ estado: 'abierto', monto: '3000.00' });

    const reparto = await repartir(retiro.id, reciboId);
    expect(reparto.estado).toBe(201);
    expect(reparto.cuerpo).toMatchObject({ forma: 'efectivo', retiroId: retiro.id, estado: 'vigente' });
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'pagada', recibo: 'pagado' });
    const entrega = await entregar(reparto.cuerpo.id, reciboId);
    expect(entrega.estado).toBe(200);

    const liquidado = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, {
      devuelto: quetzales(300000 - netoCentavos),
      faltante: '0.00',
    });

    expect(liquidado.estado).toBe(200);
    expect(liquidado.cuerpo).toMatchObject({ estado: 'liquidado', sobrante: quetzales(300000 - netoCentavos) });
    const acciones = (await auditoriaDe(retiro.id)).map((fila) => fila.accion);
    expect(acciones).toContain('pagar');
    await liquidadoNoSeAnula(liquidado.cuerpo);
  });

  it('solo el custodio marca la entrega', async () => {
    const { reciboId } = await nuevaPlanilla();
    const retiro = await abrirRetiro('nota_de_debito');
    const reparto = await repartir(retiro.id, reciboId);

    const ajeno = await entregar(reparto.cuerpo.id, reciboId, otroPagador);

    expect(ajeno.estado).toBe(422);
    expect(ajeno.cuerpo.error.codigo).toBe('solo_el_custodio_entrega');
  });

  it('no liquida con entregas pendientes ni con cifras que no cuadran', async () => {
    const { reciboId, netoCentavos } = await nuevaPlanilla();
    const retiro = await abrirRetiro();
    const reparto = await repartir(retiro.id, reciboId);

    const pendiente = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, {
      devuelto: quetzales(300000 - netoCentavos),
      faltante: '0.00',
    });
    await entregar(reparto.cuerpo.id, reciboId);
    const descuadrado = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, {
      devuelto: '1.00',
      faltante: '0.00',
    });

    expect(pendiente.cuerpo.error.codigo).toBe('retiro_con_entregas_pendientes');
    expect(descuadrado.cuerpo.error.codigo).toBe('liquidacion_no_cuadra');
  });

  it('el faltante exige su motivo', async () => {
    const { reciboId, netoCentavos } = await nuevaPlanilla();
    const retiro = await abrirRetiro();
    const reparto = await repartir(retiro.id, reciboId);
    await entregar(reparto.cuerpo.id, reciboId);
    const sobrante = 300000 - netoCentavos;

    const sinMotivo = await supervisor.post(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, {
      devuelto: quetzales(sobrante - 5000),
      faltante: '50.00',
    });
    const conMotivo = await supervisor.post(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, {
      devuelto: quetzales(sobrante - 5000),
      faltante: '50.00',
      motivoDeFaltante: 'Billetes rotos que el banco no aceptó',
      destinoDelFaltante: 'perdida',
    });

    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_faltante_obligatorio');
    expect(conMotivo.estado).toBe(200);
    expect(conMotivo.cuerpo).toMatchObject({
      estado: 'liquidado',
      faltante: '50.00',
      destinoDelFaltante: 'perdida',
    });
  });

  it('no reparte más de lo retirado', async () => {
    const { reciboId } = await nuevaPlanilla();
    const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, `Corto ${Math.random()}`, '50000.00');
    const corto = await cuenta.propietario.post(RUTA_DE_RETIROS, {
      forma: 'nota_de_debito',
      cuentaBancariaId,
      monto: '10.00',
      custodioUsuarioId: custodioId,
    });

    const respuesta = await repartir(corto.cuerpo.id, reciboId);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('retiro_sin_saldo');
  });

  it('anular el pago devuelve el efectivo al retiro y anular el retiro pide que no tenga pagos', async () => {
    const { planillaId, reciboId } = await nuevaPlanilla();
    const retiro = await abrirRetiro();
    const reparto = await repartir(retiro.id, reciboId);

    await esperarLigaDeOrigen(cuenta.propietario, retiro.movimientoId, { modulo: 'planilla' });
    const conPagos = await supervisor.post(`${RUTA_DE_RETIROS}/${retiro.id}/anular`, {
      motivo: 'El retiro se hizo por error',
    });
    const pagoAnulado = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${reparto.cuerpo.id}/anular`, {
      motivo: 'Se repartió a la persona equivocada',
    });
    const retiroAnulado = await supervisor.post(`${RUTA_DE_RETIROS}/${retiro.id}/anular`, {
      motivo: 'El retiro se hizo por error',
    });

    expect(conPagos.cuerpo.error.codigo).toBe('retiro_con_pagos');
    expect(pagoAnulado.estado).toBe(200);
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'aprobada', recibo: 'pendiente' });
    expect(retiroAnulado.estado).toBe(200);
    expect(retiroAnulado.cuerpo.estado).toBe('anulado');
    expect((await auditoriaDe(retiro.id)).map((fila) => fila.accion)).toContain('anular');
  });

  it('no deja que una sola persona saque el efectivo y lo dé por perdido (S1, S16)', async () => {
    const { reciboId, netoCentavos } = await nuevaPlanilla();
    const retiro = await abrirRetiro();
    const reparto = await repartir(retiro.id, reciboId);
    await entregar(reparto.cuerpo.id, reciboId);
    const sobrante = 300000 - netoCentavos;
    const conFaltante = {
      devuelto: '0.00',
      faltante: quetzales(sobrante),
      motivoDeFaltante: 'Se perdió el sobre con el efectivo',
      destinoDelFaltante: 'perdida',
    };
    const ruta = `${RUTA_DE_RETIROS}/${retiro.id}/liquidar`;

    const elCustodio = await cuenta.propietario.post(ruta, conFaltante);
    const sinPermiso = await otroPagador.post(ruta, conFaltante);
    const otraPersona = await supervisor.post(ruta, conFaltante);

    expect(elCustodio.estado).toBe(422);
    expect(elCustodio.cuerpo.error.codigo).toBe('custodio_no_liquida_faltante');
    expect(sinPermiso.estado).toBe(422);
    expect(sinPermiso.cuerpo.error.codigo).toBe('faltante_sin_permiso');
    expect(otraPersona.estado, JSON.stringify(otraPersona.cuerpo)).toBe(200);
    expect(otraPersona.cuerpo).toMatchObject({ estado: 'liquidado', faltante: quetzales(sobrante) });
  });

  it('el custodio no anula el retiro que tuvo a su cargo y otra persona sí (S1, S16)', async () => {
    const retiro = await abrirRetiro();
    const ruta = `${RUTA_DE_RETIROS}/${retiro.id}/anular`;
    const solicitud = { motivo: 'El efectivo no se necesitó' };

    const elCustodio = await cuenta.propietario.post(ruta, solicitud);
    const otraPersona = await supervisor.post(ruta, solicitud);

    expect(elCustodio.estado).toBe(422);
    expect(elCustodio.cuerpo.error.codigo).toBe('custodio_no_anula_retiro');
    expect(otraPersona.estado, JSON.stringify(otraPersona.cuerpo)).toBe(200);
    expect(otraPersona.cuerpo.estado).toBe('anulado');
  });

  it('el custodio sí liquida su retiro cuando devuelve todo el sobrante', async () => {
    const retiro = await abrirRetiro();

    const liquidado = await cuenta.propietario.post(`${RUTA_DE_RETIROS}/${retiro.id}/liquidar`, {
      devuelto: '3000.00',
      faltante: '0.00',
    });

    expect(liquidado.estado, JSON.stringify(liquidado.cuerpo)).toBe(200);
  });
});
