import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { cuentaConChequera, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { RUTA_DE_DESCUENTOS, embargoDe } from './planilla-descuentos.soporte.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS, RUTA_DE_RETIROS, fijarTopeDeRetiros } from './planilla-pagos.soporte.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

/** PL-8b: un finiquito de dos personas, una ya pagada de un retiro liquidado y la otra con una orden posterior. */
const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de prueba dos personas con embargo';
const FIN = '2026-03-09';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca' };

let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

const borrarCifra = () => comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);

beforeAll(async () => {
  await borrarCifra();
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  expect(cifra.estado, JSON.stringify(cifra.cuerpo)).toBe(201);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Dos personas con embargo',
    usuario: 'propietariodospersonas',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De dos personas',
    permisos: [
      ...PERMISOS_DE_PAGOS,
      'planilla.planillas.aprobar',
      'planilla.planillas.anular',
      'planilla.montos.ver',
      'planilla.embargos.ver',
    ],
  });
});

afterAll(borrarCifra);

async function otraPersona(): Promise<string> {
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }),
  );
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  return alta.cuerpo.trabajador.id as string;
}

async function calcularYAprobar(ruta: string): Promise<void> {
  expect((await cuenta.propietario.post(`${ruta}/calcular`, {})).estado).toBe(200);
  const aprobada = await aprobador.post(`${ruta}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

/** Termina a las dos el mismo día, aprueba su ordinaria y después su finiquito; devuelve la ruta de este. */
async function finiquitoDeLasDos(personas: string[]): Promise<string> {
  for (const id of personas) {
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${id}/terminar`, {
      confirmoSinInamovilidad: true,
      fechaDeFin: FIN,
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  }
  const ordinaria = `${RUTA_DE_PLANILLAS}/${(await crearPlanillaDeLaSemana(cuenta, escenario, 1)).id}`;
  const novedades = personas.map((trabajadorId) => novedadDeDias({ ...escenario, trabajadorId }, FIN));
  expect((await cuenta.propietario.post(`${ordinaria}/novedades`, { novedades })).estado).toBe(201);
  await calcularYAprobar(ordinaria);
  const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    desde: FIN,
    hasta: FIN,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const finiquito = `${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}`;
  await calcularYAprobar(finiquito);
  return finiquito;
}

async function abrirRetiro(nombre: string): Promise<string> {
  const { chequeraId } = await cuentaConChequera(cuenta.propietario, nombre, '50000.00');
  const custodioUsuarioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
  const cuerpo = { forma: 'cheque', chequeraId, monto: '3000.00', custodioUsuarioId };
  const respuesta = await cuenta.propietario.post(RUTA_DE_RETIROS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

/** Paga el recibo en efectivo de un retiro, marca la entrega y liquida el retiro; devuelve el id del pago. */
async function pagarDeUnRetiroYLiquidarlo(recibo: { id: string; neto: string }): Promise<string> {
  const retiro = `${RUTA_DE_RETIROS}/${await abrirRetiro('Retiro que se liquida')}`;
  const reparto = await cuenta.propietario.post(`${retiro}/repartir`, { reciboIds: [recibo.id] });
  expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);
  const entrega = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${reparto.cuerpo.id}/entregas`, {
    entregas: [{ reciboId: recibo.id, constancia: 'firma' }],
  });
  expect(entrega.estado, JSON.stringify(entrega.cuerpo)).toBe(200);
  const devuelto = (3000 - Number(recibo.neto)).toFixed(2);
  const liquidado = await cuenta.propietario.post(`${retiro}/liquidar`, { devuelto, faltante: '0.00' });
  expect(liquidado.estado, JSON.stringify(liquidado.cuerpo)).toBe(200);
  return reparto.cuerpo.id as string;
}

describe('finiquito de dos personas con una orden posterior para quien no ha cobrado', () => {
  it('detiene su pago y avisa que, con otra ya pagada, no se puede anular', async () => {
    const [pagada, embargada] = [escenario.trabajadorId, await otraPersona()];
    const finiquito = await finiquitoDeLasDos([pagada, embargada]);
    const recibos = (await cuenta.propietario.get(`${finiquito}/recibos`)).cuerpo as Array<{
      id: string;
      trabajadorId: string;
      neto: string;
    }>;
    const reciboDe = (trabajadorId: string) => recibos.find((r) => r.trabajadorId === trabajadorId)!;
    const pagoId = await pagarDeUnRetiroYLiquidarlo(reciboDe(pagada));
    const orden = await cuenta.propietario.post(
      RUTA_DE_DESCUENTOS,
      embargoDe(escenario, {
        trabajadorId: embargada,
        clase: 'embargo_alimentos',
        enLaLiquidacion: 'hasta_el_limite',
        fechaDeInicio: '2026-03-02',
        fechaDeNotificacion: '2026-03-02',
      }),
    );
    expect(orden.estado, JSON.stringify(orden.cuerpo)).toBe(201);

    const rechazado = await cuenta.propietario.post(
      `${RUTA_DE_RETIROS}/${await abrirRetiro('Retiro de quien tiene la orden')}/repartir`,
      {
        reciboIds: [reciboDe(embargada).id],
      },
    );
    expect(rechazado.cuerpo.error?.codigo, JSON.stringify(rechazado.cuerpo)).toBe(
      'finiquito_con_embargo_sin_considerar',
    );
    expect(rechazado.cuerpo.error.mensaje).toContain('tampoco a las demás personas');
    expect(rechazado.cuerpo.error.mensaje).toContain('consulte a su abogado');

    const planilla = await aprobador.post(`${finiquito}/anular`, { motivo: 'Llegó un embargo del juzgado' });
    expect(planilla.cuerpo.error?.codigo, JSON.stringify(planilla.cuerpo)).toBe('planilla_con_pagos');
    const pago = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${pagoId}/anular`, { motivo: 'Para recalcular' });
    expect(pago.cuerpo.error?.codigo, JSON.stringify(pago.cuerpo)).toBe('pago_de_retiro_liquidado');
  });
});
