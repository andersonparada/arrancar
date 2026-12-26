/**
 * CORREGIR-PAGO (dictamen del contador, 2026-12-26): el sueldo de marzo (neto Q3,656.80 e ISR Q400) se entregó el 31 de
 * marzo, pero se anotó el 2 de abril. La corrección mueve el pago si nada lo impide; con el mes cerrado o con un conteo,
 * solo escribe el día en que se entregó, que es el que manda en el ISR.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import {
  RUTA_DEL_ISR,
  afiliadoConSueldoMensual,
  inscribirEnElIgss,
  planillaDeMarzo,
} from './planilla-declaraciones.soporte.js';
import { PERMISOS_DE_PAGOS, RUTA_DE_PAGOS } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import {
  contado,
  guardadoAl,
  prepararGuardado,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { auditoriaDe } from './soporte/ordenes-de-bancos.js';
import { P } from './ventas-y-cobros.soporte.js';

const SALIDAS = `/api/${P}/salidas-de-valores`;
const CONTEOS = `/api/${P}/conteos-de-valores`;
const MODULOS = ['terceros', 'cuentas-por-cobrar', 'planilla', 'bancos', 'contabilidad'];
const NETO = '3656.80';
const CAJA = 'Caja de la finca';
const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let c: ContabilidadDePlanilla;
let reciboId: string;
/** El pago vigente del sueldo de marzo; cambia al moverlo. */
let pagoId: string;

async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const respuesta = await peticion;
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

const efectivoAl = async (fecha: string) => (await guardadoAl(e, fecha)).efectivo;
const isrDe = async (mes: string) => (await bien(e.dueno.get(`${RUTA_DEL_ISR}/del-mes?mes=${mes}`))).retenido as string;
const ficha = (id: string) => bien(e.dueno.get(`${RUTA_DE_PAGOS}/${id}`));
const codigos = (pago: { avisos: { codigo: string }[] }) => pago.avisos.map(({ codigo }) => codigo);
/** El límite de inicios de sesión no deja crear más personas: la que autoriza también aprueba la planilla. */
const darPermisos = (permisos: string[]) =>
  comoPropietario(
    `insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
     select (select cuenta_id from core.empresas where id = $1), $2, unnest($3::text[]) on conflict do nothing`,
    [e.cuenta.empresaId, e.autoriza.id, permisos],
  );
const corregir = (id: string, cambios: Record<string, unknown>, cliente = e.dueno) =>
  cliente.post(`${RUTA_DE_PAGOS}/${id}/corregir`, { motivo: 'Se anotó tarde', pagador: CAJA, ...cambios });

const partidasDe = (id: string) =>
  comoPropietario<{ fecha: string; glosa: string }>(
    `select fecha::text as fecha, glosa from contabilidad.partidas where origen_documento_id = $1 order by numero`,
    [id],
  );

const salidas = () =>
  comoPropietario<{ pago: string; fecha: string; estado: string; anulada: string | null; motivo: string }>(
    `select pago_de_planilla_id as pago, fecha::text as fecha, estado, fecha_de_anulacion::text as anulada, motivo
       from cuentas_por_cobrar.salidas_de_valores where empresa_id = $1 order by numero`,
    [e.cuenta.empresaId],
  );

async function prepararLasCuentas(): Promise<void> {
  const { propietario } = e.cuenta;
  await bien(
    propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo: '3', nombre: 'Caja', tipo: 'balance', naturaleza: 'deudora', esDeDetalle: false },
    }),
  );
  const caja = await crearCuentaDeDetalle(propietario, { codigo: '3.1', nombre: 'Caja de la finca' });
  const puente = await crearCuentaDeDetalle(propietario, { codigo: '3.2', nombre: 'Puente de apertura' });
  await c.enlazar('valores_por_depositar', null, caja);
  await c.enlazar('caja_general_de_planilla', null, caja);
  await c.enlazar('puente_de_apertura', null, puente);
  await bien(propietario.post(`/api/empresas/${e.cuenta.empresaId}/carga-inicial/cerrar`, { motivo: 'Revisado' }));
}

beforeAll(async () => {
  e = await prepararGuardado(entorno, { nombre: 'CorrigePago', modulos: MODULOS, desde: '2026-03-30' });
  await inscribirEnElIgss(e.cuenta);
  const escenario = await afiliadoConSueldoMensual(e.cuenta, { n: 4, numeroDeAfiliacion: '555004' });
  c = await armarContabilidadDePlanilla(
    entorno,
    { cuenta: e.cuenta, escenario: escenario as never },
    { nombre: 'Corrige', inicio: '2026-03-01' },
  );
  await prepararLasCuentas();
  await darPermisos([...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar']);
  await contado(e, 10_000);
  const planillaId = await planillaDeMarzo(e.cuenta, { escenario, aprobador: e.autoriza.cliente });
  const [recibo] = await bien(e.dueno.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`));
  reciboId = recibo.id;
  await viajarA('2026-04-02', [e.dueno, e.autoriza.cliente]);
  const pago = await bien(
    e.dueno.post(`${RUTA_DE_PAGOS}/sin-banco`, {
      ...{ recibos: [{ reciboId, constancia: 'firma' }], pagador: CAJA, delDineroGuardado: true },
    }),
  );
  pagoId = pago.id;
});

afterAll(() => {
  vi.useRealTimers();
});

describe('corregir sin conteo y con los meses abiertos', () => {
  it('sin dinero el día real se rechaza y no cambia nada', async () => {
    const respuesta = await corregir(pagoId, { fechaDeEntrega: '2026-03-29' });

    expect(respuesta.cuerpo.error.codigo).toBe('efectivo_guardado_insuficiente');
    expect((await ficha(pagoId)).estado).toBe('vigente');
    expect(await salidas()).toEqual([expect.objectContaining({ pago: pagoId, estado: 'vigente' })]);
  });

  it('exige además el permiso de pagar y no admite una corrección sin cambios ni una fecha futura', async () => {
    await darPermisos(['planilla.pagos.anular']);

    const sinPagar = await corregir(pagoId, { fechaDeEntrega: '2026-03-31' }, e.autoriza.cliente);
    const igual = await corregir(pagoId, { fechaDeEntrega: '2026-04-02' });
    const futura = await corregir(pagoId, { fechaDeEntrega: '2026-04-03' });

    expect(sinPagar.estado, JSON.stringify(sinPagar.cuerpo)).toBe(403);
    expect(igual.cuerpo.error.codigo).toBe('correccion_sin_cambios');
    expect(futura.cuerpo.error.codigo).toBe('fecha_de_pago_invalida');
  });

  it('la reversa lleva la fecha original y el pago nuevo la real; el ISR pasa a marzo y el doble envío no repite', async () => {
    const anterior = pagoId;
    const antes = await ficha(anterior);
    expect([await isrDe('2026-03-01'), await isrDe('2026-04-01')]).toEqual(['0.00', '400.00']);
    const pedido = { fechaDeEntrega: '2026-03-31', claveDeIdempotencia: randomUUID() };

    const nuevo = await bien(corregir(anterior, pedido));
    const repetido = await bien(corregir(anterior, pedido));

    pagoId = nuevo.id;
    expect(repetido.id).toBe(nuevo.id);
    expect(nuevo).toMatchObject({ fecha: '2026-03-31', fechaDeEntrega: null, estado: 'vigente', monto: NETO });
    expect(nuevo.numero).not.toBe(antes.numero);
    expect(nuevo.recibos[0]).toMatchObject({ entregadoEn: antes.recibos[0].entregadoEn, constancia: 'firma' });
    expect(codigos(nuevo)).toEqual(['isr_cambia_de_mes', 'boleta_por_reimprimir']);
    expect(await ficha(anterior)).toMatchObject({
      ...{ estado: 'anulado', fechaDeAnulacion: '2026-04-02', reemplazadoPor: { id: nuevo.id } },
    });
    expect(await ficha(nuevo.id)).toMatchObject({ reemplazaA: { id: anterior }, motivoDeCorreccion: 'Se anotó tarde' });
    expect(await salidas()).toEqual([
      expect.objectContaining({ pago: anterior, estado: 'anulado', fecha: '2026-04-02', anulada: '2026-04-02' }),
      expect.objectContaining({ pago: nuevo.id, estado: 'vigente', fecha: '2026-03-31' }),
    ]);
    expect([await efectivoAl('2026-03-31'), await efectivoAl('2026-04-02')]).toEqual(['6343.20', '6343.20']);
    expect([await isrDe('2026-03-01'), await isrDe('2026-04-01')]).toEqual(['400.00', '0.00']);
    expect(await saldoDeLaCuenta(c.cuentas.sueldos)).toBe(0);
    expect((await partidasDe(nuevo.id))[0]).toMatchObject({ fecha: '2026-03-31' });
    expect((await partidasDe(nuevo.id))[0]!.glosa).toContain('se entregó el 31/03/2026');
  });

  it('solo quién pagó y la huella: el mismo pago, sin partidas nuevas', async () => {
    const antes = await partidasDe(pagoId);

    const corregido = await bien(
      corregir(pagoId, {
        ...{ fechaDeEntrega: '2026-03-31', pagador: 'Don Luis' },
        constancias: [{ reciboId, constancia: 'huella' }],
      }),
    );

    expect(corregido).toMatchObject({ id: pagoId, pagador: 'Don Luis', avisos: [] });
    expect(corregido.recibos[0]).toMatchObject({ constancia: 'huella' });
    expect(await partidasDe(pagoId)).toEqual(antes);
    expect((await auditoriaDe(pagoId)).map(({ accion }) => accion)).toContain('corregir');
  });
});

describe('cuando los libros ya no se mueven', () => {
  it('un día anterior al inicio de la contabilidad solo se escribe, y se avisa', async () => {
    const antes = await partidasDe(pagoId);

    const corregido = await bien(corregir(pagoId, { fechaDeEntrega: '2026-02-27', pagador: 'Don Luis' }));

    expect(corregido).toMatchObject({ id: pagoId, fecha: '2026-03-31', fechaDeEntrega: '2026-02-27' });
    expect(await partidasDe(pagoId)).toEqual(antes);
    expect(codigos(corregido)).toEqual([
      ...['antes_del_inicio_de_la_planilla', 'isr_cambia_de_mes'],
      ...['antes_del_inicio_de_la_contabilidad', 'boleta_por_reimprimir'],
    ]);
    expect([await isrDe('2026-02-01'), await isrDe('2026-03-01')]).toEqual(['400.00', '0.00']);
    await bien(corregir(pagoId, { fechaDeEntrega: '2026-03-31', pagador: 'Don Luis' }));
  });

  it('con marzo cerrado solo se escribe el día real, y el ISR pasa a abril', async () => {
    await bien(cerrarMes(e.cuenta.propietario, 3, { motivo: 'Cierre de la prueba' }));
    const antes = await partidasDe(pagoId);
    const numero = (await ficha(pagoId)).numero;

    const corregido = await bien(corregir(pagoId, { fechaDeEntrega: '2026-04-01', pagador: 'Don Luis' }));

    expect(corregido).toMatchObject({ id: pagoId, numero, fecha: '2026-03-31', fechaDeEntrega: '2026-04-01' });
    expect(codigos(corregido)).toContain('los_libros_no_se_movieron');
    expect(await partidasDe(pagoId)).toEqual(antes);
    expect([await isrDe('2026-03-01'), await isrDe('2026-04-01')]).toEqual(['0.00', '400.00']);
    expect(await efectivoAl('2026-03-31')).toBe('6343.20');
  });

  it('con un conteo del día real en adelante no se toca lo contado', async () => {
    await bien(e.dueno.post(CONTEOS, { efectivo: '6343.20' }));

    const corregido = await bien(corregir(pagoId, { fechaDeEntrega: '2026-03-31', pagador: 'Don Luis' }));

    expect(corregido).toMatchObject({ id: pagoId, fecha: '2026-03-31', fechaDeEntrega: null });
    expect((await salidas()).filter(({ estado }) => estado === 'vigente')).toHaveLength(1);
    expect(await isrDe('2026-03-01')).toBe('400.00');
  });

  it('anulado y repetido después de contar: con fecha de hoy, su día real y el aviso del faltante', async () => {
    await viajarA('2026-04-10', [e.dueno]);
    const conteo = await bien(e.dueno.post(CONTEOS, { efectivo: '6000.00' }));
    await bien(
      e.dueno.post(`${CONTEOS}/${conteo.id}/ajustes`, {
        ...{ motivo: 'Falta dinero', tipo: 'faltante', destinoDelFaltante: 'perdida' },
      }),
    );
    await bien(e.dueno.post(`${RUTA_DE_PAGOS}/${pagoId}/anular`, { motivo: 'Se pagó con otro recibo' }));
    await viajarA('2026-04-12', [e.dueno]);
    const pagar = (cambios: Record<string, unknown>) =>
      e.dueno.post(`${RUTA_DE_PAGOS}/sin-banco`, {
        ...{ recibos: [{ reciboId, constancia: 'firma' }], pagador: CAJA, delDineroGuardado: true, ...cambios },
      });

    const conFechaVieja = await pagar({ fecha: '2026-04-01' });
    const pago = await bien(pagar({ fechaDeEntrega: '2026-03-31' }));

    expect(conFechaVieja.cuerpo.error.codigo).toBe('dinero_ya_contado');
    expect(pago).toMatchObject({ fecha: '2026-04-12', fechaDeEntrega: '2026-03-31' });
    expect(codigos(pago)).toEqual(['isr_cambia_de_mes', 'faltante_que_era_el_pago']);
    expect([await isrDe('2026-03-01'), await isrDe('2026-04-01')]).toEqual(['400.00', '0.00']);
    expect((await bien(e.dueno.get(SALIDAS))).filas[0]).toMatchObject({ entregadoEl: '2026-03-31' });
  });

  it('ni al corregir ni con el dinero guardado se acepta un año mal escrito', async () => {
    const [vigente] = (await bien(e.dueno.get(`${RUTA_DE_PAGOS}?estado=vigente`))) as { id: string }[];

    const corregido = await corregir(vigente!.id, { fechaDeEntrega: '2019-03-01' });
    const soloElPagador = await corregir(vigente!.id, { fechaDeEntrega: '2026-01-28', pagador: 'Don Luis' });

    expect([corregido, soloElPagador].map((r) => r.cuerpo.error?.codigo)).toEqual([
      'dia_de_entrega_muy_anterior',
      'dia_de_entrega_muy_anterior',
    ]);
    expect((await ficha(vigente!.id)).inicioDeLaPlanilla).toBe('2026-03-01');
  });

  it('un pago con fecha de un mes cerrado dice la fecha como se muestra y qué hacer', async () => {
    const respuesta = await e.dueno.post(`${RUTA_DE_PAGOS}/sin-banco`, {
      ...{ recibos: [{ reciboId, constancia: 'firma' }], pagador: CAJA, delDineroGuardado: true, fecha: '2026-03-30' },
    });

    expect(respuesta.cuerpo.error).toMatchObject({
      codigo: 'periodo_contable_cerrado',
      mensaje: expect.stringContaining(
        'No se puede registrar dinero con fecha 30/03/2026: ese mes ya está cerrado en la contabilidad. Anótelo',
      ),
    });
  });
});
