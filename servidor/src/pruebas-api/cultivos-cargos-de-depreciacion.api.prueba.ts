/**
 * Cargos por depreciación (CU-6b): la propuesta con la depreciación que cierra Activos fijos, la plantación a su
 * campaña y la maquinaria a la bolsa, el saldo de la bolsa, repetir, anular (con la bolsa ya repartida), la auditoría
 * permanente y los permisos. Los activos llegan por la orden de Activos fijos, como los entregará Cultivos en CU-8.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import '../modulos/core/contratos/activos-fijos-origen.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { auditoriaDe } from './cultivos.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/cultivos/cargos-por-depreciacion';
const REPARTOS = '/api/cultivos/repartos';
const entorno = usarEntornoApi();

let e: EscenarioDeSiembras;
let mes: string;
let tractorId: string;
let cafetalId: string;
let campanaId: string;
let rubroDeTierra: string;
let rubroOtros: string;

const propietario = () => e.cuenta.propietario;
const propuesta = (localidadId = e.localidadId) =>
  propietario().get(`${RUTA}/propuesta?localidadId=${localidadId}&mes=${mes}`);
const cuerpo = (cargos: Array<Record<string, unknown>>) => ({ localidadId: e.localidadId, mes, cargos });
const cargo = (activoFijoId: string, cambios: Record<string, unknown> = {}) => ({ activoFijoId, ...cambios });

async function operador(): Promise<Operador> {
  const [fila] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
    e.cuenta.usuario,
  ]);
  return { usuarioId: fila!.id, cuentaId: e.cuenta.cuentaId, empresaId: e.cuenta.empresaId, esSuperacceso: false };
}

/** Un activo entregado por otro módulo, ya disponible, con su costo en centavos. */
async function recibirActivo(origenId: string, descripcion: string, costoCentavos: number): Promise<string> {
  const quien = { ...(await operador()), recursosAlcanceTotal: ['empresas.localidades'] };
  const { activoId } = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(quien, () =>
    mediador.enviar(quien, 'activos-fijos.recibir_activo_de_origen', {
      modulo: 'cultivos',
      origenId,
      claseIncisoFiscal: 'plantaciones',
      descripcion,
      localidadId: e.localidadId,
      fechaDisponible: '2026-09-10',
      costoCentavos,
    }),
  );
  return activoId;
}

/**
 * Una plantación con su activo y su campaña. CU-8 hará esto al pasarla a producción; mientras, la prueba liga el
 * activo y vuelve campaña el ciclo de formación directo en la base.
 */
async function plantacionConActivo(): Promise<{ activoId: string; campanaId: string }> {
  const parcelaId = await crearParcelaSembrable(e, { codigo: 'CD-PERM', uso: 'cultivo_permanente' });
  const creada = await propietario().post(RUTA_DE_PLANTACIONES, {
    codigo: 'CD-PL',
    localidadId: e.localidadId,
    cultivoId: e.permanenteId,
    fechaDeSiembra: '2026-03-01',
    plantas: 1000,
    parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const activoId = await recibirActivo(creada.cuerpo.id, 'Cafetal de la finca', 20_000_000);
  await comoPropietario('update cultivos.plantaciones set activo_fijo_id = $1 where id = $2', [
    activoId,
    creada.cuerpo.id,
  ]);
  const [ciclo] = await comoPropietario<{ id: string }>(
    "update cultivos.ciclos set clase = 'campana', estado = 'en_curso' where plantacion_id = $1 returning id",
    [creada.cuerpo.id],
  );
  return { activoId, campanaId: ciclo!.id };
}

async function nombreDelRubro(nombre: string): Promise<string> {
  const rubros = await propietario().get('/api/cultivos/rubros');
  const rubro = rubros.cuerpo.find((r: { nombre: string }) => r.nombre === nombre);
  expect(rubro, `rubro ${nombre}`).toBeDefined();
  return rubro.id as string;
}

async function cerrarElMes(): Promise<void> {
  const revision = await propietario().get(`/api/activos-fijos/depreciacion/${mes}/revision`);
  const cierre = await propietario().post(`/api/activos-fijos/depreciacion/${mes}/cerrar`, {
    huella: revision.cuerpo.huella,
  });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
}

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'cargosdepreciacion', ['activos-fijos']);
  rubroDeTierra = await nombreDelRubro('Preparación de tierra');
  rubroOtros = await nombreDelRubro('Otros');
  tractorId = await recibirActivo(randomUUID(), 'Tractor de la finca', 15_000_000);
  ({ activoId: cafetalId, campanaId } = await plantacionConActivo());
  mes = (await propietario().get('/api/activos-fijos/depreciacion')).cuerpo.siguienteMes as string;
});

describe('antes de que Activos fijos cierre el mes', () => {
  it('la propuesta va vacía y avisa, y cargar es depreciacion_no_disponible', async () => {
    const respuesta = await propuesta();
    const cargar = await propietario().post(RUTA, cuerpo([cargo(tractorId)]));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.renglones).toEqual([]);
    expect(respuesta.cuerpo.avisos).toEqual([expect.objectContaining({ codigo: 'sin_depreciacion_cerrada' })]);
    expect(cargar.estado).toBe(422);
    expect(cargar.cuerpo.error.codigo).toBe('depreciacion_no_disponible');
  });
});

describe('con el mes cerrado', () => {
  let cargos: Array<Record<string, any>>;

  beforeAll(async () => {
    await cerrarElMes();
  });

  it('la propuesta pone la plantación en su campaña y la maquinaria en la bolsa, con sus rubros', async () => {
    const respuesta = await propuesta();
    const renglon = (id: string) =>
      respuesta.cuerpo.renglones.find((r: { activoFijoId: string }) => r.activoFijoId === id);

    expect(renglon(tractorId)).toMatchObject({ destino: 'bolsa', rubroId: rubroDeTierra, motivoDeNoCarga: null });
    expect(renglon(cafetalId)).toMatchObject({
      destino: 'campana',
      cicloId: campanaId,
      rubroId: rubroOtros,
      motivoDeNoCarga: null,
    });
    expect(Number(renglon(tractorId).pendiente)).toBeGreaterThan(0);
  });

  it('carga los dos: la campaña recibe una fila del auxiliar y la bolsa suma su saldo', async () => {
    const respuesta = await propietario().post(RUTA, cuerpo([cargo(tractorId), cargo(cafetalId)]));
    cargos = respuesta.cuerpo;
    const costos = await propietario().get(`${RUTA_DE_CICLOS}/${campanaId}/costos`);
    const reparto = await propietario().get(`${REPARTOS}/propuesta?localidadId=${e.localidadId}&mes=${mes}`);
    const deTractor = cargos.find((c) => c.activoFijoId === tractorId)!;
    const deCafetal = cargos.find((c) => c.activoFijoId === cafetalId)!;

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(deTractor).toMatchObject({ cicloId: null, forma: 'automatica', estado: 'vigente', rubroId: rubroDeTierra });
    expect(deCafetal).toMatchObject({ cicloId: campanaId, rubroId: rubroOtros });
    expect(costos.cuerpo.filas).toEqual([
      expect.objectContaining({ origen: 'depreciacion', monto: deCafetal.monto, esReversa: false }),
    ]);
    expect(reparto.cuerpo.saldoDeLaBolsa).toBe(deTractor.monto);
  });

  it('cargar otra vez lo mismo es repetir', async () => {
    const repetido = await propietario().post(RUTA, cuerpo([cargo(tractorId)]));

    expect(repetido.estado).toBe(422);
    expect(repetido.cuerpo.error.codigo).toBe('cargo_de_depreciacion_repetido');
    expect((await propuesta()).cuerpo.renglones).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ activoFijoId: tractorId, motivoDeNoCarga: 'ya_cargada', pendiente: '0.00' }),
      ]),
    );
  });

  it('lista y trae el cargo con su activo, rubro y ciclo', async () => {
    const lista = await propietario().get(`${RUTA}?mes=${mes}`);
    const uno = await propietario().get(`${RUTA}/${cargos[0]!.id}`);

    expect(lista.cuerpo).toHaveLength(2);
    expect(uno.cuerpo).toMatchObject({ id: cargos[0]!.id, activoCodigo: expect.any(String) });
  });

  it('lo cargado a la bolsa que ya se repartió no se anula hasta anular el reparto', async () => {
    const deTractor = cargos.find((c) => c.activoFijoId === tractorId)!;
    const reparto = await propietario().post(REPARTOS, { localidadId: e.localidadId, mes, rubroId: rubroDeTierra });
    expect(reparto.estado, JSON.stringify(reparto.cuerpo)).toBe(201);

    const rechazo = await propietario().post(`${RUTA}/${deTractor.id}/anular`, { motivo: 'Error' });
    await propietario().post(`${REPARTOS}/${reparto.cuerpo.id}/anular`, { motivo: 'Primero el reparto' });
    const despues = await propietario().post(`${RUTA}/${deTractor.id}/anular`, { motivo: 'Error' });

    expect(rechazo.estado).toBe(422);
    expect(rechazo.cuerpo.error.codigo).toBe('bolsa_sin_saldo');
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(200);
    expect((await auditoriaDe(deTractor.id)).map((a) => a.accion)).toEqual(['anular']);
  });

  it('anular el de la campaña agrega la fila contraria; no se anula dos veces y se puede cargar de nuevo', async () => {
    const deCafetal = cargos.find((c) => c.activoFijoId === cafetalId)!;

    const anulado = await propietario().post(`${RUTA}/${deCafetal.id}/anular`, { motivo: 'Mes equivocado' });
    const costos = await propietario().get(`${RUTA_DE_CICLOS}/${campanaId}/costos`);
    const otraVez = await propietario().post(`${RUTA}/${deCafetal.id}/anular`, { motivo: 'Otra vez' });
    const recargado = await propietario().post(RUTA, cuerpo([cargo(cafetalId)]));

    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Mes equivocado' });
    const deDepreciacion = costos.cuerpo.filas.filter((f: { origen: string }) => f.origen === 'depreciacion');
    expect(deDepreciacion.map((f: { monto: string }) => f.monto)).toEqual([deCafetal.monto, `-${deCafetal.monto}`]);
    expect(otraVez.cuerpo.error.codigo).toBe('cargo_de_depreciacion_ya_anulado');
    expect(recargado.estado, JSON.stringify(recargado.cuerpo)).toBe(201);
    expect((await auditoriaDe(deCafetal.id)).map((a) => a.accion)).toEqual(['anular']);
  });

  it('su auditoría es permanente y el rubro usado ya está en uso', async () => {
    const permanentes = await comoPropietario<{ recurso: string }>(
      "select recurso from core.recursos_de_auditoria_permanente where recurso = 'cultivos.cargos-por-depreciacion'",
      [],
    );
    const eliminar = await propietario().delete(`/api/cultivos/rubros/${rubroDeTierra}`);

    expect(permanentes).toHaveLength(1);
    expect(eliminar.estado).toBe(422);
  });
});

describe('sin Activos fijos y sin permisos', () => {
  let sinCostos: ClienteApi;
  let sinPermiso: ClienteApi;

  beforeAll(async () => {
    const permisos = ['ver', 'crear', 'anular'].map((accion) => `cultivos.cargos-por-depreciacion.${accion}`);
    sinCostos = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Sincostos',
      apellidos: 'Cargo',
      permisos,
    });
    sinPermiso = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Sincargo',
      apellidos: 'Permiso',
      permisos: ['cultivos.costos.ver'],
    });
  });

  it('sin cultivos.costos.ver el dinero de los cargos es 403', async () => {
    const respuestas = await Promise.all([
      sinCostos.get(RUTA),
      sinCostos.get(`${RUTA}/${randomUUID()}`),
      sinCostos.get(`${RUTA}/propuesta?localidadId=${e.localidadId}&mes=${mes}`),
      sinCostos.post(RUTA, cuerpo([cargo(tractorId)])),
      sinCostos.post(`${RUTA}/${randomUUID()}/anular`, { motivo: 'x' }),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([403, 403, 403, 403, 403]);
    expect(respuestas[0]?.cuerpo.error.codigo).toBe('sin_permiso_de_costos');
  });

  it('sin el permiso del módulo cada ruta es 403', async () => {
    const respuestas = await Promise.all([
      sinPermiso.get(RUTA),
      sinPermiso.post(RUTA, cuerpo([cargo(tractorId)])),
      sinPermiso.post(`${RUTA}/${randomUUID()}/anular`, { motivo: 'x' }),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([403, 403, 403]);
  });

  it('con Activos fijos apagado, proponer y cargar responden requiere_activos_fijos; listar sigue', async () => {
    const sin = await armarEscenarioDeSiembras(entorno, 'cargossinactivos');
    const raiz = sin.cuenta.propietario;

    const respuestas = await Promise.all([
      raiz.get(`${RUTA}/propuesta?localidadId=${sin.localidadId}&mes=${mes}`),
      raiz.post(RUTA, { localidadId: sin.localidadId, mes, cargos: [cargo(randomUUID())] }),
      raiz.get(RUTA),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([422, 422, 200]);
    expect(respuestas[0]?.cuerpo.error.codigo).toBe('requiere_activos_fijos');
    expect(respuestas[1]?.cuerpo.error.codigo).toBe('requiere_activos_fijos');
  });
});
