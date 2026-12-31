/**
 * CXC-DG-C, commit 3 (§19 y §20 M-5): pagar una planilla o un anticipo «Del dinero guardado de las ventas» es un solo
 * acto en Planilla, y sus anulaciones devuelven, dejan o corrigen la salida.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { nitValido } from './soporte/escenario-de-documentos.js';
import {
  contado,
  guardadoAl,
  prepararGuardado,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  estadoDe,
  fijarVariableDePlanilla,
  planillaAprobada,
} from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const HOY = '2026-12-14';
const SALIDAS = `/api/${P}/salidas-de-valores`;
const ANTICIPOS = '/api/planilla/anticipos';
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let planilla: EscenarioDePlanilla;
let aprobador: ClienteApi;
let otra: string;
let semana = 0;

const efectivo = async () => (await guardadoAl(e, HOY)).efectivo;
const aNumero = (texto: string) => Math.round(Number(texto) * 100);
const nueva = () => planillaAprobada(e.cuenta, { escenario: planilla, semana: semana++, aprobador });
const pagar = (reciboId: string, cambios: Record<string, unknown> = {}, cliente: ClienteApi = e.dueno) =>
  cliente.post(`${RUTA_DE_PAGOS}/sin-banco`, {
    ...{ recibos: [{ reciboId, constancia: 'firma' }], pagador: 'Caja de la finca', delDineroGuardado: true },
    ...cambios,
  });
const anticipo = (monto: string) =>
  e.dueno.post(ANTICIPOS, {
    ...{ trabajadorId: planilla.trabajadorId, monto, forma: 'efectivo_sin_banco', pagador: 'Caja' },
    ...{ constancia: 'firma', delDineroGuardado: true },
  });
const anularPorError = (descuentoId: string, a?: { monto: string }) =>
  e.dueno.post(`/api/planilla/descuentos/${descuentoId}/anular`, {
    ...{ motivo: 'Se registró a la persona equivocada', causa: 'registro_por_error' },
    dineroDeLaCaja: a ? 'a_otra_persona' : 'no_salio',
    ...(a && { correcto: { trabajadorId: otra, pagador: 'Caja', constancia: 'firma', monto: a.monto } }),
  });
const salidasVigentes = async () =>
  ((await e.dueno.get(SALIDAS)).cuerpo.filas as Array<Record<string, unknown>>).filter((s) => s.estado === 'vigente');
const codigosDe = (respuesta: { cuerpo: { advertencias: { codigo: string }[] } }) =>
  respuesta.cuerpo.advertencias.map(({ codigo }) => codigo);
const ok = (respuesta: { estado: number; cuerpo: unknown }) =>
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);

async function darPermisos(permisos: string[]): Promise<void> {
  await comoPropietario(
    `insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
     select (select cuenta_id from core.empresas where id = $1), $2, unnest($3::text[]) on conflict do nothing`,
    [e.cuenta.empresaId, e.autoriza.id, permisos],
  );
}

async function otraPersona(): Promise<string> {
  const terceroId = await nuevaPersona(e.cuenta, { nit: nitValido('7700001') });
  const alta = await e.dueno.post('/api/planilla/trabajadores', altaDeTrabajador({ ...planilla, terceroId }));
  ok(alta);
  return alta.cuerpo.trabajador.id;
}

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'PagaGuardado',
    modulos: ['terceros', 'cuentas-por-cobrar', 'planilla', 'bancos'],
    desde: HOY,
  });
  planilla = await prepararPlanilla(e.cuenta);
  otra = await otraPersona();
  // El límite de inicios de sesión no deja crear más personas: la que ya autoriza aprueba las planillas.
  await darPermisos([...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar']);
  aprobador = e.autoriza.cliente;
  await fijarVariableDePlanilla(entorno, e.cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'avisar',
  });
  await contado(e, 3000);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('pagar la planilla del dinero guardado, con Bancos activo', () => {
  it('sin decir que sale de lo guardado, Bancos activo sigue rechazando el efectivo', async () => {
    const { reciboId } = await nueva();

    const respuesta = await pagar(reciboId, { delDineroGuardado: false });

    expect(respuesta.cuerpo.error.codigo).toBe('pago_sin_banco_con_bancos_activo');
    expect(await efectivo()).toBe('3000.00');
  });

  it('baja lo guardado, liga la salida al pago y al anularlo vuelve con fecha de hoy', async () => {
    const { reciboId, netoCentavos } = await nueva();

    const pago = await pagar(reciboId);

    ok(pago);
    expect(pago.cuerpo.forma).toBe('efectivo_sin_banco');
    expect(aNumero(await efectivo())).toBe(300000 - netoCentavos);
    const [salida] = await salidasVigentes();
    expect(salida).toMatchObject({ destino: 'planilla', pagoDePlanillaId: pago.cuerpo.id });
    const ficha = await e.dueno.get(`${RUTA_DE_PAGOS}/${pago.cuerpo.id}`);
    expect(ficha.cuerpo.salioDelDineroGuardado).toBe(true);
    const desdeVentas = await e.dueno.post(`${SALIDAS}/${salida!.id}/anular`, { motivo: 'Error' });
    expect(desdeVentas.cuerpo.error.codigo).toBe('salida_de_planilla');
    const anular = `${RUTA_DE_PAGOS}/${pago.cuerpo.id}/anular`;
    const otroDia = await e.dueno.post(anular, { motivo: 'No se entregó', fecha: '2026-12-13' });
    expect(otroDia.cuerpo.error.codigo).toBe('salida_de_planilla_se_anula_hoy');
    ok(await e.dueno.post(anular, { motivo: 'No se entregó' }));
    expect(await efectivo()).toBe('3000.00');
    expect(await salidasVigentes()).toEqual([]);
  });

  it('al repetir un pago anulado con una fecha anterior, el rechazo dice que ese dinero volvió hoy', async () => {
    const { reciboId, planillaId } = await nueva();
    const pago = await pagar(reciboId);
    ok(pago);
    ok(await e.dueno.post(`${RUTA_DE_PAGOS}/${pago.cuerpo.id}/anular`, { motivo: 'Se anotó mal la fecha' }));

    const repetido = await pagar(reciboId, { fecha: '2026-12-13' });

    expect(repetido.cuerpo.error).toMatchObject({
      codigo: 'efectivo_guardado_insuficiente',
      mensaje:
        'No alcanza el efectivo guardado en esa fecha, porque el pago anulado volvió con fecha de hoy. ' +
        'No se registró nada. Anótelo con fecha de hoy y guarde el día en que se entregó.',
    });
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'aprobada', recibo: 'pendiente' });
    expect(await efectivo()).toBe('3000.00');
  });

  it('quien no puede registrar salidas no paga de lo guardado, y no queda nada', async () => {
    const { reciboId, planillaId } = await nueva();
    await darPermisos(['planilla.pagos.ver', 'planilla.pagos.pagar']);

    const respuesta = await pagar(reciboId, {}, e.autoriza.cliente);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'aprobada', recibo: 'pendiente' });
    expect(await efectivo()).toBe('3000.00');
  });

  it('si no alcanza, no queda ni el pago ni la salida, y el rechazo no dice la cifra', async () => {
    const { reciboId, planillaId, netoCentavos } = await nueva();
    const dejar = ((netoCentavos - 1) / 100).toFixed(2);
    const resto = ((300000 - netoCentavos + 1) / 100).toFixed(2);
    const retiro = await e.dueno.post(SALIDAS, { destino: 'dueno', entregadoA: 'Ana', motivo: 'x', efectivo: resto });
    ok(retiro);

    const respuesta = await pagar(reciboId);

    expect(respuesta.cuerpo.error).toMatchObject({
      codigo: 'efectivo_guardado_insuficiente',
      mensaje: 'No hay tanto efectivo guardado en esa fecha.',
    });
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'aprobada', recibo: 'pendiente' });
    expect(await efectivo()).toBe(dejar);
    ok(await e.dueno.post(`${SALIDAS}/${retiro.cuerpo.id}/anular`, { motivo: 'Error' }));
  });
});

describe('a la vez', () => {
  it('una salida y un pago de Planilla por el mismo dinero: entra uno solo', async () => {
    const { reciboId } = await nueva();
    const todo = await efectivo();
    const salida = { destino: 'dueno', entregadoA: 'Ana', motivo: 'Retiro', efectivo: todo };

    const respuestas = await Promise.all([pagar(reciboId), e.dueno.post(SALIDAS, salida)]);

    expect(respuestas.filter(({ estado }) => estado < 300)).toHaveLength(1);
    expect(aNumero(await efectivo())).toBeGreaterThanOrEqual(0);
    const [entro] = respuestas.filter(({ estado }) => estado < 300);
    const esPago = entro!.cuerpo.forma === 'efectivo_sin_banco';
    const deshacer = esPago ? `${RUTA_DE_PAGOS}/${entro!.cuerpo.id}` : `${SALIDAS}/${entro!.cuerpo.id}`;
    ok(await e.dueno.post(`${deshacer}/anular`, { motivo: 'Se anotó dos veces' }));
    expect(await efectivo()).toBe(todo);
  });
});

describe('anticipos del dinero guardado y sus anulaciones (M-5)', () => {
  it('«no salió» devuelve el dinero y no manda a depositarlo contra la caja de planilla', async () => {
    const dado = await anticipo('200.00');
    ok(dado);
    expect(await efectivo()).toBe('2800.00');
    const ficha = await e.dueno.get(`/api/planilla/descuentos/${dado.cuerpo.descuento.id}`);
    expect(ficha.cuerpo.salioDelDineroGuardado).toBe(true);

    const anulado = await anularPorError(dado.cuerpo.descuento.id);

    ok(anulado);
    expect(codigosDe(anulado)).toContain('efectivo_vuelve_al_dinero_guardado');
    expect(codigosDe(anulado)).not.toContain('efectivo_vuelve_a_la_caja');
    expect(JSON.stringify(anulado.cuerpo.advertencias)).toContain('ya volvió al dinero guardado');
    expect(JSON.stringify(anulado.cuerpo.advertencias)).not.toContain('a la caja');
    expect(await efectivo()).toBe('3000.00');
  });

  it('«salió a otra persona» por lo mismo deja la salida, ligada al anticipo correcto', async () => {
    const dado = await anticipo('200.00');
    ok(dado);
    const [antes] = await salidasVigentes();

    ok(await anularPorError(dado.cuerpo.descuento.id, { monto: '200.00' }));

    const [despues, ...mas] = await salidasVigentes();
    expect(mas).toEqual([]);
    expect(despues!.id).toBe(antes!.id);
    const [correcto] = await comoPropietario<{ id: string }>(
      'select id from planilla.descuentos_programados where id <> $1 and trabajador_id = $2 order by creado_en desc limit 1',
      [dado.cuerpo.descuento.id, otra],
    );
    expect(despues!.anticipoDePlanillaId).toBe(correcto!.id);
    expect(await efectivo()).toBe('2800.00');
    ok(await anularPorError(correcto!.id));
    expect(await efectivo()).toBe('3000.00');
  });

  it('por otro monto se anula y se saca el correcto: 500.00 que eran 300.00 bajan 300.00', async () => {
    const dado = await anticipo('500.00');
    ok(dado);

    const anulado = await anularPorError(dado.cuerpo.descuento.id, { monto: '300.00' });

    ok(anulado);
    expect(codigosDe(anulado)).toContain('efectivo_vuelve_al_dinero_guardado');
    expect(codigosDe(anulado)).not.toContain('efectivo_vuelve_a_la_caja');
    expect(JSON.stringify(anulado.cuerpo.advertencias)).toContain('Q200.00 vuelven al dinero guardado');
    expect(JSON.stringify(anulado.cuerpo.advertencias)).not.toContain('a la caja');
    expect(await efectivo()).toBe('2700.00');
    const vigentes = await salidasVigentes();
    expect(vigentes).toEqual([expect.objectContaining({ efectivo: '300.00', destino: 'planilla' })]);
  });

  it('el que quedó «por pagar» sale de lo guardado cuando otra persona lo paga', async () => {
    const clave = 'planilla.anticipos.separacion_de_funciones';
    await fijarVariableDePlanilla(entorno, e.cuenta.empresaId, { clave, valor: 'bloquear' });
    const registrado = await anticipo('100.00');
    ok(registrado);
    expect(await efectivo()).toBe('2700.00');

    await darPermisos(['planilla.descuentos.ver', 'planilla.anticipos.pagar', `${P}.salidas-de-valores.crear`]);

    const pago = await e.autoriza.cliente.post(`${ANTICIPOS}/${registrado.cuerpo.descuento.id}/pagar`, {
      ...{ forma: 'efectivo_sin_banco', pagador: 'Caja', constancia: 'firma', delDineroGuardado: true },
    });

    ok(pago);
    expect(await efectivo()).toBe('2600.00');
  });
});
