/** PL-EMB-1, paso 8: los pendientes de lo retenido, los informes al juzgado y el plazo de cada empresa. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario, sinDisparador } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { RUTA_DE_DESCUENTOS, planillaConDias } from './planilla-descuentos.soporte.js';
import { aprobar, calcular } from './planilla-embargos-reintegro.soporte.js';
import { empresaParaEmbargos, type EmpresaParaEmbargos } from './planilla-embargos-segunda-persona.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const RUTA = '/api/planilla/retenciones';
const INFORMES = '/api/planilla/informes-al-juzgado';
const entorno = usarEntornoApi();

let empresa: EmpresaParaEmbargos;
let planillaId: string;
let primera: string;
let sinNada: string;
let aprobador: ClienteApi;

beforeAll(async () => {
  empresa = await empresaParaEmbargos(entorno, 'Pendientes');
  const alimentos = { clase: 'embargo_alimentos', cuota: '5000.00' };
  primera = (await empresa.registrar({ ...alimentos, fechaDeNotificacion: '2026-02-10' })).id;
  const despues = { fechaDeNotificacion: '2026-02-20', expediente: '01234-2026-00002' };
  sinNada = (await empresa.registrar({ ...alimentos, ...despues })).id;
  aprobador = await crearUsuarioConPermisos(entorno, empresa.cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De pendientes',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  planillaId = await planillaConDias(empresa.cuenta, { escenario: empresa.escenario, semana: 0 });
  await calcular(empresa, planillaId);
  const aprobada = await aprobar({ aprobador }, planillaId);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
});

const listar = async () => {
  const respuesta = await empresa.cuenta.propietario.get(RUTA);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

const pendienteDe = async (descuentoId: string) =>
  (await listar()).faltaInformar.find((falta: { descuentoId: string }) => falta.descuentoId === descuentoId);

const informar = (descuentoId: string, cambios: Record<string, unknown> = {}) =>
  empresa.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${descuentoId}/informes`, {
    planillaId,
    asunto: 'no_alcanza',
    fecha: '2026-03-10',
    medio: 'en_persona',
    ...cambios,
  });

describe('pendientes de lo retenido', () => {
  it('unos alimentos en cero salen urgentes el primer día, aunque no haya nada por pagar', async () => {
    const respuesta = await listar();

    expect(respuesta).toMatchObject({ plazoEnDias: 5, sinComprobante: [] });
    expect(respuesta.lineas.map((linea: { descuentoId: string }) => linea.descuentoId)).toEqual([primera]);
    expect(await pendienteDe(sinNada)).toMatchObject({
      planillaId,
      motivos: ['no_alcanza'],
      urgente: true,
      vencido: false,
      diasDesdeLaAprobacion: 0,
    });
  });

  it('el plazo es de la empresa y, pasado, solo resalta', async () => {
    await sinDisparador('planilla.planillas', 'proteger_planilla', () =>
      comoPropietario(`update planilla.planillas set aprobada_en = now() - interval '8 days' where id = $1`, [
        planillaId,
      ]),
    );

    expect(await pendienteDe(sinNada)).toMatchObject({ diasDesdeLaAprobacion: 8, vencido: true });

    const clave = 'planilla.embargos.dias_para_resolver_disputa';
    await fijarVariableDePlanilla(entorno, empresa.cuenta.empresaId, { clave, valor: 10 });
    expect(await listar()).toMatchObject({ plazoEnDias: 10 });
    expect(await pendienteDe(sinNada)).toMatchObject({ vencido: false, urgente: true });
  });
});

describe('informes al juzgado', () => {
  let informeId: string;

  it('con la constancia deja de faltar el informe; sin acuse queda un aviso', async () => {
    const respuesta = await informar(sinNada);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ planillaId, avisos: [{ codigo: 'informe_sin_acuse' }] });
    informeId = respuesta.cuerpo.id;
    expect(await pendienteDe(sinNada)).toBeUndefined();
  });

  it('el acuse se anota después', async () => {
    const respuesta = await empresa.cuenta.propietario.put(`${INFORMES}/${informeId}/acuse`, { acuse: 'Sello 15' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ acuse: 'Sello 15', avisos: [] });
  });

  it('anulado vuelve a faltar, se sigue listando y queda en la auditoría', async () => {
    const motivo = 'Se anotó en otra orden';
    expect((await empresa.cuenta.propietario.post(`${INFORMES}/${informeId}/anular`, { motivo })).estado).toBe(204);

    expect(await pendienteDe(sinNada)).toBeDefined();
    const lista = await empresa.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${sinNada}/informes`);
    expect(lista.cuerpo).toMatchObject([{ id: informeId, estado: 'anulado', motivoDeAnulacion: motivo }]);
    const acciones = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'planilla.descuentos' and registro_id = $1 order by creado_en`,
      [sinNada],
    );
    expect(acciones.map(({ accion }) => accion)).toEqual(expect.arrayContaining(['crear', 'corregir', 'anular']));
  });

  it('un informe sin planilla cubre las aprobadas hasta su fecha', async () => {
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date());

    expect((await informar(sinNada, { planillaId: null, fecha: hoy })).estado).toBe(201);

    expect(await pendienteDe(sinNada)).toBeUndefined();
  });

  it('rechaza una fecha futura y una planilla que no lleva la orden', async () => {
    const futura = await informar(primera, { fecha: '2099-01-01' });
    const ajena = await informar(primera, { planillaId: '00000000-0000-4000-8000-000000000000' });

    expect([futura.estado, ajena.estado]).toEqual([400, 400]);
  });

  it('sin ver embargos no se ve ni se registra', async () => {
    const sinEmbargos = await crearUsuarioConPermisos(entorno, empresa.cuenta, {
      nombres: 'Sin embargos',
      apellidos: 'De pendientes',
      permisos: ['planilla.descuentos.ver', 'planilla.descuentos.crear', 'planilla.montos.ver'],
    });
    const ruta = `${RUTA_DE_DESCUENTOS}/${primera}/informes`;

    const cuerpo = { asunto: 'otro', fecha: '2026-03-10', medio: 'correo' };
    for (const respuesta of [await sinEmbargos.get(ruta), await sinEmbargos.post(ruta, cuerpo)]) {
      expect(respuesta.cuerpo.error.codigo).toBe('embargos_sin_permiso');
    }
    expect((await listar()).faltaInformar.length).toBeGreaterThan(0);
  });
});
