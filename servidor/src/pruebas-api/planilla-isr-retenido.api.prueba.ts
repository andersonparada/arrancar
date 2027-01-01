import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { esperarLigaDeOrigen } from './soporte/ligas-de-bancos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditoriaDe, cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import {
  MES,
  PERMISOS_DE_DECLARACIONES,
  RUTA_DE_DECLARACIONES,
  RUTA_DEL_ISR,
  afiliadoConSueldoMensual,
  eventosDelRegistro,
  inscribirEnElIgss,
  planillaDeMarzo,
} from './planilla-declaraciones.soporte.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

/** PL-10: el ISR retenido de marzo de 2026 (Q400 de una persona) se paga a la SAT una sola vez por mes. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let pagador: ClienteApi;
let sinMontos: ClienteApi;
let cuentaBancariaId: string;
let planillaId: string;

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
    nombre: 'ISR retenido',
    usuario: 'propietarioisrretenido',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await inscribirEnElIgss(cuenta);
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Del ISR',
    permisos: [...PERMISOS_DE_DECLARACIONES, 'planilla.planillas.aprobar'],
  });
  pagador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Pagador',
    apellidos: 'Del ISR',
    permisos: [
      ...PERMISOS_DE_DECLARACIONES,
      'planilla.declaraciones.ver',
      'planilla.declaraciones.pagar',
      'planilla.declaraciones.anular',
    ],
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin montos',
    apellidos: 'Del ISR',
    permisos: [
      'planilla.declaraciones.ver',
      'planilla.declaraciones.pagar',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  // Estas pruebas cuentan por devengo (marzo); el criterio de pago tiene su propio bloque al final.
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.isr.mes_de_retencion',
    valor: 'devengo',
  });
  planillaId = await planillaDeMarzo(cuenta, {
    escenario: await afiliadoConSueldoMensual(cuenta, { n: 3, numeroDeAfiliacion: '555003' }),
    aprobador,
  });
  cuentaBancariaId = (await cuentaConChequera(cuenta.propietario, 'Cuenta del ISR', '50000.00')).cuentaBancariaId;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const pagar = (cliente: ClienteApi, cuerpo: Record<string, unknown> = {}) =>
  cliente.post(RUTA_DEL_ISR, { mes: MES, cuentaBancariaId, ...cuerpo });

describe('el ISR retenido del mes', () => {
  it('se calcula de las planillas aprobadas, sin cifras para quien no ve montos', async () => {
    const conMontos = await pagador.get(`${RUTA_DEL_ISR}/del-mes?mes=${MES}`);
    const sin = await sinMontos.get(`${RUTA_DEL_ISR}/del-mes?mes=${MES}`);
    const otroMes = await pagador.get(`${RUTA_DEL_ISR}/del-mes?mes=2026-01-01`);

    expect(conMontos.cuerpo).toEqual({ mes: MES, retenido: '400.00', cifrasOcultas: false, pago: null, avisos: [] });
    expect(sin.cuerpo).toEqual({ mes: MES, retenido: null, cifrasOcultas: false, pago: null, avisos: [] });
    expect(otroMes.cuerpo.retenido).toBe('0.00');
  });
});

describe('pagar el ISR retenido', () => {
  let pagoId: string;

  it('rechaza un mes sin retención, un mes mal escrito y a quien no ve montos', async () => {
    const sinRetencion = await pagar(pagador, { mes: '2026-01-01' });
    const mal = await pagar(pagador, { mes: '2026-03-10' });
    const sinPermiso = await pagar(sinMontos);

    expect(sinRetencion.cuerpo.error.codigo).toBe('isr_sin_retencion');
    expect(mal.cuerpo.error.codigo).toBe('mes_de_declaracion_invalido');
    expect(sinPermiso.estado).toBe(400);
    expect(sinPermiso.cuerpo.error.codigo).toBe('montos_sin_permiso');
  });

  it('paga el total con una nota de Bancos con su concepto y no deja pagar dos veces el mes', async () => {
    const pago = await pagar(pagador);
    const otra = await pagar(pagador);

    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(pago.cuerpo).toMatchObject({ mes: MES, monto: '400.00', estado: 'vigente' });
    pagoId = pago.cuerpo.id;
    const [concepto] = await comoPropietario<{ clave: string }>(
      `select c.clave_de_sistema as clave from bancos.movimientos m
         join bancos.conceptos c on c.id = m.concepto_id where m.id = $1`,
      [pago.cuerpo.movimientoId],
    );
    expect(concepto?.clave).toBe('pago_de_isr_retenido');
    expect(otra.estado).toBe(422);
    expect(otra.cuerpo.error.codigo).toBe('isr_ya_pagado');
    expect((await pagador.get(`${RUTA_DEL_ISR}/del-mes?mes=${MES}`)).cuerpo.pago).toMatchObject({ id: pagoId });
  });

  it('Bancos no anula esa nota; se anula desde Planilla y el mes se puede pagar otra vez', async () => {
    const lista = (await pagador.get(RUTA_DEL_ISR)).cuerpo as Array<{ id: string; movimientoId: string }>;
    const intento = await cuenta.propietario.post(`/api/bancos/notas/${lista[0]!.movimientoId}/anular`, {
      motivo: 'Intento desde Bancos',
      fecha: hoyEnGuatemala(),
    });
    await esperarLigaDeOrigen(cuenta.propietario, lista[0]!.movimientoId, { modulo: 'planilla' });
    const anulado = await pagador.post(`${RUTA_DEL_ISR}/${pagoId}/anular`, { motivo: 'Se pagó con otra cuenta' });
    const otraVez = await pagar(pagador);

    expect(intento.cuerpo.error.codigo).toBe('movimiento_de_planilla');
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo.estado).toBe('anulado');
    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(201);
    expect((await auditoriaDe(pagoId)).map(({ accion }) => accion)).toEqual(['pagar', 'anular']);
    expect(await eventosDelRegistro('pagoId', pagoId)).toEqual([
      'planilla.isr_retenido_pagado',
      'planilla.pago_de_isr_anulado',
    ]);
  });
});

describe('los avisos de lo pendiente', () => {
  it('sin planillas en el mes anterior a hoy no hay nada que avisar', async () => {
    const avisos = await pagador.get(`${RUTA_DE_DECLARACIONES}/avisos`);

    expect(avisos.estado).toBe(200);
    expect(avisos.cuerpo).toEqual([]);
  });
});

describe('el mes del ISR retenido por pago (criterio por omisión)', () => {
  const delMes = (mes: string) => pagador.get(`${RUTA_DEL_ISR}/del-mes?mes=${mes}`);

  it('un recibo sin pago todavía no cuenta y avisa que se verá en el mes en que se pague', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: 'planilla.isr.mes_de_retencion', valor: null });
    const respuesta = await delMes(MES);

    expect(respuesta.cuerpo.retenido).toBe('0.00');
    expect(respuesta.cuerpo.avisos.map(({ codigo }: { codigo: string }) => codigo)).toContain(
      'isr_con_recibos_sin_pagar',
    );
  });

  it('con el pago del recibo, el ISR cuenta en el mes de la fecha real del pago y sale si se anula', async () => {
    const [recibo] = await comoPropietario<{ id: string }>(`select id from planilla.recibos where planilla_id = $1`, [
      planillaId,
    ]);
    const { chequeraId } = await cuentaConChequera(cuenta.propietario, 'Cheques del ISR', '50000.00');
    const pago = await cuenta.propietario.post('/api/planilla/pagos/cheques', {
      cheques: [{ reciboId: recibo!.id, chequeraId }],
    });
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    const [fila] = await comoPropietario<{ mes: string }>(
      `select to_char(date_trunc('month', fecha), 'YYYY-MM-DD') as mes from planilla.pagos where id = $1`,
      [pago.cuerpo[0].id],
    );

    const delPago = await delMes(fila!.mes);
    const delDevengo = await delMes(MES);
    const anulado = await cuenta.propietario.post(`/api/planilla/pagos/${pago.cuerpo[0].id}/anular`, {
      motivo: 'Se anula para la prueba',
    });
    const despues = await delMes(fila!.mes);

    expect(delPago.cuerpo.retenido).toBe('400.00');
    // Marzo ya se había pagado a la SAT y ahora no retiene nada: parte de lo del mes del pago puede ser lo mismo.
    // El mes del pago es el que corre: además se dice que todavía no se puede pagar.
    expect(delPago.cuerpo.avisos.map(({ codigo }: { codigo: string }) => codigo)).toEqual([
      'isr_pagado_en_otro_mes',
      'isr_mes_sin_terminar',
    ]);
    expect(delDevengo.cuerpo.retenido).toBe('0.00');
    expect(delDevengo.cuerpo.avisos.map(({ codigo }: { codigo: string }) => codigo)).toContain('isr_pagado_de_mas');
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(despues.cuerpo.retenido).toBe('0.00');
  });
});

describe('un recibo con neto 0 y con ISR (compensado con un anticipo) con el criterio de pago', () => {
  const delMes = (mes: string) => pagador.get(`${RUTA_DEL_ISR}/del-mes?mes=${mes}`);
  const codigos = (cuerpo: { avisos: { codigo: string }[] }) => cuerpo.avisos.map(({ codigo }) => codigo);
  /** Cambia la planilla y marca sus recibos sin pago, saltando la protección de planillas aprobadas (solo en la prueba). */
  const ubicar = (fechaDePago: string, aprobadaEn: string) =>
    comoPropietario(
      `set session_replication_role = replica;
       update planilla.planillas set fecha_de_pago = '${fechaDePago}', aprobada_en = '${aprobadaEn}' where id = '${planillaId}';
       update planilla.recibos set estado_de_pago = 'sin_pago' where planilla_id = '${planillaId}'`,
      [],
    );

  it('aprobado antes de su fecha de pago cuenta en el mes de la fecha de pago, sin avisar que falta pagarlo', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: 'planilla.isr.mes_de_retencion', valor: null });
    await ubicar('2026-04-05', '2026-03-31T18:00:00-06:00');

    const abril = await delMes('2026-04-01');
    const marzo = await delMes(MES);

    expect(abril.cuerpo.retenido).toBe('400.00');
    expect(marzo.cuerpo.retenido).toBe('0.00');
    expect(codigos(abril.cuerpo)).not.toContain('isr_con_recibos_sin_pagar');
    expect(codigos(marzo.cuerpo)).not.toContain('isr_con_recibos_sin_pagar');
  });

  it('aprobado después de su fecha de pago cuenta en el mes de la aprobación (hora de Guatemala)', async () => {
    await ubicar('2026-04-05', '2026-05-03T15:00:00Z');
    const enMayo = await delMes('2026-05-01');
    const enAbril = await delMes('2026-04-01');
    await ubicar('2026-04-05', '2026-05-01T02:00:00Z');
    const deNocheEnAbril = await delMes('2026-04-01');

    expect(enMayo.cuerpo.retenido).toBe('400.00');
    expect(enAbril.cuerpo.retenido).toBe('0.00');
    expect(deNocheEnAbril.cuerpo.retenido).toBe('400.00');
  });

  it('con devengo no cambia nada: cuenta en marzo', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.isr.mes_de_retencion',
      valor: 'devengo',
    });

    expect((await delMes(MES)).cuerpo.retenido).toBe('400.00');
  });
});

describe('pagar el ISR de un mes que todavía no termina', () => {
  it('se bloquea por omisión con mes_no_cerrado (la opción avisar se prueba en los casos de uso)', async () => {
    const mesEnCurso = `${hoyEnGuatemala().slice(0, 7)}-01`;
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.isr.mes_de_retencion',
      valor: 'devengo',
    });
    const bloqueado = await pagar(pagador, { mes: mesEnCurso });

    expect(bloqueado.estado).toBe(422);
    expect(bloqueado.cuerpo.error.codigo).toBe('mes_no_cerrado');
  });
});
