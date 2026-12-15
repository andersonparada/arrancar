/** CU-6f: reabrir un mes de Activos fijos con cargos vigentes de Cultivos (veto o anulación según la configuración). */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe } from './cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { recibirActivo } from './soporte/recibir-activo.js';

const RUTA = '/api/cultivos/cargos-por-depreciacion';
const REPARTOS = '/api/cultivos/repartos';
const CODIGO_DEL_VETO = 'mes_con_cargos_de_depreciacion_de_cultivos';
const MODO = 'cultivos.depreciacion.al_reabrir_activos_fijos';
const entorno = usarEntornoApi();

let e: EscenarioDeSiembras;
let mes: string;
let tractorId: string;
let cicloId: string;
let sinAlcance: ClienteApi;
let sinPermisoDeAnular: ClienteApi;

const propietario = () => e.cuenta.propietario;
const reabrir = (cliente: ClienteApi = propietario(), motivo = 'Falta un costo del flete') =>
  cliente.post(`/api/activos-fijos/depreciacion/${mes}/reabrir`, { motivo });
const cargos = async () => (await propietario().get(`${RUTA}?mes=${mes}`)).cuerpo as Array<Record<string, any>>;
const vigentes = async () => (await cargos()).filter((c) => c.estado === 'vigente');

async function cerrarElMes(): Promise<void> {
  const revision = await propietario().get(`/api/activos-fijos/depreciacion/${mes}/revision`);
  const cierre = await propietario().post(`/api/activos-fijos/depreciacion/${mes}/cerrar`, {
    huella: revision.cuerpo.huella,
  });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
}

/** Cierra el mes y carga el tractor: una parte al ciclo y el resto a la bolsa común. */
async function cerrarYCargar(): Promise<void> {
  await cerrarElMes();
  const pedidos = [{ activoFijoId: tractorId }, { activoFijoId: tractorId, monto: '400', cicloId }];
  const cargado = await propietario().post(RUTA, { localidadId: e.localidadId, mes, cargos: pedidos });
  expect(cargado.estado, JSON.stringify(cargado.cuerpo)).toBe(201);
}

async function anularTodos(): Promise<void> {
  for (const cargo of await vigentes()) await propietario().post(`${RUTA}/${cargo.id}/anular`, { motivo: 'Prueba' });
}

async function fijarModo(valor: 'bloquear' | 'anular_cargos'): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const respuesta = await entorno.soporte.put(`/api/configuracion/${MODO}`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba de CU-6f',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'reaperturacargos', ['activos-fijos']);
  tractorId = await recibirActivo(e, {
    origenId: randomUUID(),
    descripcion: 'Tractor de la finca',
    costoCentavos: 15_000_000,
  });
  const parcelaId = await crearParcelaSembrable(e, { codigo: 'RC-ANUAL', uso: 'cultivo_anual' });
  const ciclo = await propietario().post(RUTA_DE_CICLOS, cuerpoDeCiclo(e, parcelaId, { codigo: 'RC-CA' }));
  cicloId = ciclo.cuerpo.id;
  await propietario().get('/api/cultivos/rubros');
  mes = (await propietario().get('/api/activos-fijos/depreciacion')).cuerpo.siguienteMes as string;
  const reabrirSolo = ['activos-fijos.depreciacion.reabrir'];
  sinAlcance = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Reabresinalcance',
    apellidos: 'Cargo',
    permisos: [...reabrirSolo, 'cultivos.cargos-por-depreciacion.anular'],
  });
  sinPermisoDeAnular = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Reabresinanular',
    apellidos: 'Cargo',
    permisos: reabrirSolo,
  });
});

describe('un mes sin cargos de Cultivos', () => {
  it('se reabre como siempre', async () => {
    await cerrarElMes();

    const respuesta = await reabrir();

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  });
});

describe('con el modo bloquear (predeterminado)', () => {
  beforeAll(cerrarYCargar);

  it('no reabre: el mensaje nombra activo, localidad, ciclo y bolsa con sus montos', async () => {
    const respuesta = await reabrir();

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe(CODIGO_DEL_VETO);
    expect(respuesta.cuerpo.error.mensaje).toContain('Cultivos ya cargó la depreciación de');
    expect(respuesta.cuerpo.error.mensaje).toContain('a 2 ciclos o bolsas');
    expect(respuesta.cuerpo.error.mensaje).toContain('ciclo RC-CA');
    expect(respuesta.cuerpo.error.mensaje).toContain('bolsa común');
    expect(respuesta.cuerpo.error.mensaje).toContain('Q 400.00');
    expect(await vigentes()).toHaveLength(2);
  });

  it('quien reabre sin ver la localidad ni los costos recibe el mismo mensaje, sin los montos', async () => {
    const respuesta = await reabrir(sinPermisoDeAnular);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe(CODIGO_DEL_VETO);
    expect(respuesta.cuerpo.error.mensaje).toContain('ciclo RC-CA');
    expect(respuesta.cuerpo.error.mensaje).not.toContain('Q 400.00');
  });

  it('con los cargos anulados reabre', async () => {
    await anularTodos();

    const respuesta = await reabrir();

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  });
});

describe('con el modo anular_cargos', () => {
  beforeAll(async () => {
    await fijarModo('anular_cargos');
    await cerrarYCargar();
  });

  it('sin el permiso de anular o sin ver las localidades veta todo y no anula nada', async () => {
    const sinPermiso = await reabrir(sinPermisoDeAnular);
    const sinLocalidad = await reabrir(sinAlcance);

    expect(sinPermiso.cuerpo.error?.codigo).toBe(CODIGO_DEL_VETO);
    expect(sinLocalidad.cuerpo.error?.codigo).toBe(CODIGO_DEL_VETO);
    expect(sinLocalidad.cuerpo.error.mensaje).toContain('no tiene permiso para anular');
    expect(await vigentes()).toHaveLength(2);
  });

  it('con un reparto de la bolsa veta todo y nombra el reparto', async () => {
    const [rubro] = await comoPropietario<{ id: string }>("select id from cultivos.rubros where nombre = 'Otros'", []);
    const reparto = await propietario().post(REPARTOS, { localidadId: e.localidadId, mes, rubroId: rubro!.id });
    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);

    const respuesta = await reabrir();

    expect(respuesta.cuerpo.error.codigo).toBe(CODIGO_DEL_VETO);
    expect(respuesta.cuerpo.error.mensaje).toContain('Antes hay que anular el reparto de la bolsa');
    expect(await vigentes()).toHaveLength(2);
    await propietario().post(`${REPARTOS}/${reparto.cuerpo.id}/anular`, { motivo: 'Primero el reparto' });
  });

  it('con un ciclo cerrado veta todo y nombra el cierre', async () => {
    await comoPropietario("update cultivos.ciclos set estado = 'cerrado', fecha_de_cierre = $2 where id = $1", [
      cicloId,
      mes,
    ]);

    const respuesta = await reabrir();
    await comoPropietario("update cultivos.ciclos set estado = 'planificado', fecha_de_cierre = null where id = $1", [
      cicloId,
    ]);

    expect(respuesta.cuerpo.error.codigo).toBe(CODIGO_DEL_VETO);
    expect(respuesta.cuerpo.error.mensaje).toContain('el cierre del ciclo RC-CA');
    expect(await vigentes()).toHaveLength(2);
  });

  it('con todo en orden anula todos los cargos, con su motivo, su auditoría y su evento', async () => {
    const antes = await vigentes();

    const respuesta = await reabrir(propietario(), 'Falta el flete');

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await vigentes()).toHaveLength(0);
    const anulados = (await cargos()).filter((c) => antes.some((a) => a.id === c.id));
    for (const cargo of anulados) {
      expect(cargo.estado).toBe('anulado');
      expect(cargo.motivoDeAnulacion).toMatch(
        /^Depreciación de \d{2}\/\d{4} reabierta en Activos fijos: Falta el flete$/,
      );
      expect((await auditoriaDe(cargo.id)).map((a) => a.accion)).toEqual(['anular']);
    }
    const eventos = await comoPropietario<{ n: string }>(
      `select count(*) n from core.registro_de_eventos
        where nombre = 'cultivos.cargo_de_depreciacion_anulado' and datos->>'cargoId' = any($1::text[])`,
      [antes.map((a) => a.id)],
    );
    expect(Number(eventos[0]!.n)).toBe(2);
  });

  it('cambiar el modo exige motivo y deja la entrada permanente en la auditoría', async () => {
    const sin = await entorno.soporte.put(`/api/configuracion/${MODO}`, { nivel: 'empresa', valor: 'bloquear' });
    const permanentes = await comoPropietario(
      "select 1 from core.recursos_de_auditoria_permanente where recurso = 'cultivos.configuracion'",
      [],
    );

    expect(sin.estado).toBe(400);
    expect(permanentes).toHaveLength(1);
  });
});

describe('la propuesta cuando hay más cargado que la depreciación vigente', () => {
  it('marca el renglón y avisa cargado_de_mas', async () => {
    await cerrarYCargar();
    await comoPropietario(
      'update cultivos.cargos_por_depreciacion set monto = monto * 2 where activo_fijo_id = $1 and ciclo_id is null',
      [tractorId],
    );

    const { cuerpo } = await propietario().get(`${RUTA}/propuesta?localidadId=${e.localidadId}&mes=${mes}`);

    expect(cuerpo.renglones).toEqual([
      expect.objectContaining({ activoFijoId: tractorId, motivoDeNoCarga: 'cargado_de_mas' }),
    ]);
    expect(cuerpo.avisos).toEqual([expect.objectContaining({ codigo: 'cargado_de_mas' })]);
  });
});
