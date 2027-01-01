import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { esperarLigaDeOrigen } from './soporte/ligas-de-bancos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditoriaDe, cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  APROBACION,
  MES,
  PERMISOS_DE_DECLARACIONES,
  RUTA_DE_DECLARACIONES,
  afiliadoConSueldoMensual,
  eventosDelRegistro,
  inscribirEnElIgss,
  planillaDeMarzo,
} from './planilla-declaraciones.soporte.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

/**
 * PL-10: la declaración del IGSS de marzo de 2026 con una persona afiliada (sueldo Q4,000: base Q4,000, laboral Q193.20,
 * patronal Q426.80, IRTRA Q40 e INTECAP Q40, Q700 en total) y una segunda planilla del mes todavía sin aprobar.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let aprobador: ClienteApi;
let declarante: ClienteApi;
let sinMontos: ClienteApi;
let aprobada: string;
let pendiente: string;
let declaracionId: string;
let cuentaBancariaId: string;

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
    nombre: 'Declaraciones',
    usuario: 'propietariodeclaraciones',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await inscribirEnElIgss(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De declaraciones',
    permisos: [...PERMISOS_DE_DECLARACIONES, 'planilla.planillas.aprobar', 'planilla.planillas.anular'],
  });
  declarante = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Declarante',
    apellidos: 'Del IGSS',
    permisos: [
      ...PERMISOS_DE_DECLARACIONES,
      'planilla.declaraciones.ver',
      'planilla.declaraciones.preparar',
      'planilla.declaraciones.presentar',
      'planilla.declaraciones.pagar',
      'planilla.declaraciones.anular',
    ],
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin montos',
    apellidos: 'De declaraciones',
    permisos: [
      'planilla.declaraciones.ver',
      'planilla.declaraciones.preparar',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  aprobada = await planillaDeMarzo(cuenta, {
    escenario: await afiliadoConSueldoMensual(cuenta, { n: 1, numeroDeAfiliacion: '555001' }),
    aprobador,
  });
  pendiente = await planillaDeMarzo(cuenta, {
    escenario: await afiliadoConSueldoMensual(cuenta, { n: 2, numeroDeAfiliacion: null }),
  });
  cuentaBancariaId = (await cuentaConChequera(cuenta.propietario, 'Cuenta de cuotas', '50000.00')).cuentaBancariaId;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

describe('preparar la declaración', () => {
  it('rechaza un mes mal escrito, un mes sin recibos que coticen y a quien no ve montos', async () => {
    const mal = await declarante.post(RUTA_DE_DECLARACIONES, { mes: '2026-03-15' });
    const vacio = await declarante.post(RUTA_DE_DECLARACIONES, { mes: '2026-01-01' });
    const sinPermiso = await sinMontos.post(RUTA_DE_DECLARACIONES, { mes: MES });

    expect(mal.cuerpo.error.codigo).toBe('mes_de_declaracion_invalido');
    expect(vacio.estado).toBe(422);
    expect(vacio.cuerpo.error.codigo).toBe('declaracion_sin_recibos');
    expect(sinPermiso.estado).toBe(400);
    expect(sinPermiso.cuerpo.error.codigo).toBe('montos_sin_permiso');
  });

  it('suma solo la planilla aprobada y avisa de la que falta aprobar', async () => {
    const respuesta = await declarante.post(RUTA_DE_DECLARACIONES, { mes: MES });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    declaracionId = respuesta.cuerpo.id;
    expect(respuesta.cuerpo).toMatchObject({
      mes: MES,
      estado: 'preparada',
      trabajadores: 1,
      base: '4000.00',
      laboral: '193.20',
      patronal: '426.80',
      irtra: '40.00',
      intecap: '40.00',
      total: '700.00',
      altas: 1,
      bajas: 0,
    });
    expect(respuesta.cuerpo.avisos).toEqual([
      { codigo: 'planillas_sin_aprobar', detalle: '1' },
      { codigo: 'cuota_minima_sin_estimar', detalle: '' },
    ]);
    // Con una planilla del mes sin aprobar no se da el ajuste.
    expect(respuesta.cuerpo.ajusteEstimado).toBeNull();
  });

  it('no se prepara dos veces el mismo mes', async () => {
    const otra = await declarante.post(RUTA_DE_DECLARACIONES, { mes: MES });

    expect(otra.estado).toBe(422);
    expect(otra.cuerpo.error.codigo).toBe('declaracion_ya_existe');
  });

  it('quien no ve montos la ve sin cifras', async () => {
    const ficha = await sinMontos.get(`${RUTA_DE_DECLARACIONES}/${declaracionId}`);

    expect(ficha.estado).toBe(200);
    expect(ficha.cuerpo).toMatchObject({
      estado: 'preparada',
      total: null,
      laboral: null,
      base: null,
      trabajadores: 1,
    });
  });
});

describe('presentar y bloquear el mes', () => {
  it('pide el número de la planilla del IGSS y no deja pagar antes de presentar', async () => {
    const sinNumero = await declarante.post(`${RUTA_DE_DECLARACIONES}/${declaracionId}/presentada`, {
      numeroDePlanillaIgss: 'ab',
      totalDeLaBoleta: '700.00',
    });
    const pagar = await declarante.post(`${RUTA_DE_DECLARACIONES}/${declaracionId}/pagar`, { cuentaBancariaId });

    expect(sinNumero.estado).toBe(400);
    expect(pagar.estado).toBe(422);
    expect(pagar.cuerpo.error.codigo).toBe('declaracion_en_otro_estado');
  });

  it('presentada, el mes no admite aprobar ni anular planillas', async () => {
    const presentada = await declarante.post(`${RUTA_DE_DECLARACIONES}/${declaracionId}/presentada`, {
      numeroDePlanillaIgss: 'PL-2026-03',
      totalDeLaBoleta: '700.00',
    });
    const aprobar = await aprobador.post(`${RUTA_DE_PLANILLAS}/${pendiente}/aprobar`, APROBACION);
    const anular = await aprobador.post(`${RUTA_DE_PLANILLAS}/${aprobada}/anular`, {
      motivo: 'Error de captura en la planilla',
    });

    expect(presentada.estado, JSON.stringify(presentada.cuerpo)).toBe(200);
    expect(presentada.cuerpo).toMatchObject({ estado: 'presentada', numeroDePlanillaIgss: 'PL-2026-03' });
    expect(aprobar.estado).toBe(422);
    expect(aprobar.cuerpo.error.codigo).toBe('mes_de_igss_presentado');
    expect(anular.estado).toBe(422);
    expect(anular.cuerpo.error.codigo).toBe('mes_de_igss_presentado');
  });
});

describe('pagar y anular', () => {
  let movimientoId: string;

  it('paga las cuotas con una nota de Bancos con su concepto y publica el evento', async () => {
    const pagada = await declarante.post(`${RUTA_DE_DECLARACIONES}/${declaracionId}/pagar`, { cuentaBancariaId });

    expect(pagada.estado, JSON.stringify(pagada.cuerpo)).toBe(200);
    expect(pagada.cuerpo).toMatchObject({ estado: 'pagada', total: '700.00' });
    movimientoId = pagada.cuerpo.pagoMovimientoId;
    const [concepto] = await comoPropietario<{ clave: string; monto: string }>(
      `select c.clave_de_sistema as clave, m.monto::text as monto from bancos.movimientos m
         join bancos.conceptos c on c.id = m.concepto_id where m.id = $1`,
      [movimientoId],
    );
    expect(concepto).toMatchObject({ clave: 'pago_de_cuotas_igss', monto: '700.00' });
    expect(await eventosDelRegistro('declaracionId', declaracionId)).toEqual(['planilla.declaracion_pagada']);
  });

  it('Bancos no anula la nota de una declaración pagada', async () => {
    const intento = await cuenta.propietario.post(`/api/bancos/notas/${movimientoId}/anular`, {
      motivo: 'Intento desde Bancos',
      fecha: hoyEnGuatemala(),
    });

    expect(intento.cuerpo.error.codigo).toBe('movimiento_de_planilla');
    await esperarLigaDeOrigen(cuenta.propietario, movimientoId, { modulo: 'planilla' });
  });

  it('anular la declaración pagada anula la nota, libera el mes y deja el rastro', async () => {
    const sinPermiso = await sinMontos.post(`${RUTA_DE_DECLARACIONES}/${declaracionId}/anular`, {
      motivo: 'Se declaró con una cifra mal',
    });
    const anulada = await declarante.post(`${RUTA_DE_DECLARACIONES}/${declaracionId}/anular`, {
      motivo: 'Se declaró con una cifra mal',
    });
    const aprobarAhora = await aprobador.post(`${RUTA_DE_PLANILLAS}/${pendiente}/aprobar`, APROBACION);

    expect(sinPermiso.estado).toBe(403);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo.estado).toBe('anulada');
    expect(aprobarAhora.estado, JSON.stringify(aprobarAhora.cuerpo)).toBe(200);
    const [nota] = await comoPropietario<{ anulada: boolean; revertida: boolean }>(
      'select anulado_en is not null as anulada, revertido_en is not null as revertida from bancos.movimientos where id = $1',
      [movimientoId],
    );
    expect(nota!.anulada || nota!.revertida).toBe(true);
    expect((await auditoriaDe(declaracionId)).map(({ accion }) => accion)).toEqual([
      'crear',
      'autorizar',
      'pagar',
      'anular',
    ]);
    expect(await eventosDelRegistro('declaracionId', declaracionId)).toEqual([
      'planilla.declaracion_pagada',
      'planilla.pago_de_declaracion_anulado',
    ]);
  });

  it('el mes anulado se prepara de nuevo con las dos planillas aprobadas', async () => {
    const otra = await declarante.post(RUTA_DE_DECLARACIONES, { mes: MES });

    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(201);
    expect(otra.cuerpo).toMatchObject({ trabajadores: 2, total: '1400.00' });
    expect(otra.cuerpo.avisos).toEqual([{ codigo: 'afiliacion_sin_numero', detalle: '1' }]);
    const lista = await declarante.get(RUTA_DE_DECLARACIONES);
    expect(lista.cuerpo.map((d: { estado: string }) => d.estado).sort()).toEqual(['anulada', 'preparada']);
  });
});
