/** CA-9a: reabrir el año, mes a mes, y volver a cerrarlo (cierre anual §7.1 y §10). */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_EJERCICIOS,
  cerrarAnio,
  cerrarLosMeses,
  conPermisosDelEjercicio,
  enlazar,
  prepararAnioPorCerrar,
} from './soporte/escenario-de-cierre-del-ejercicio.js';
import { RUTA_DE_PERIODOS, reabrirMes } from './soporte/escenario-de-cierre-mensual.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import type { EscenarioDeEstados } from './soporte/escenario-de-estados-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-20T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
conPermisosDelEjercicio();
let escenario: EscenarioDeEstados;

const propietario = () => escenario.cuenta.propietario;
const reabrir = (motivo = 'Falta una factura de diciembre') =>
  propietario().post(`${RUTA_DE_EJERCICIOS}/2026/reabrir`, { motivo });
const lista = async () => (await propietario().get(RUTA_DE_PERIODOS)).cuerpo;
const partidasDelSistema = () =>
  consultar<{ tipo: string; estado: string; numero_de_diario: number | null }>(
    `select tipo, estado, numero_de_diario from contabilidad.partidas
      where tipo in ('cierre', 'traslado') and empresa_id = $1 order by tipo, estado`,
    [escenario.cuenta.empresaId],
  );
const estados = async () => (await partidasDelSistema()).map((p) => `${p.tipo}:${p.estado}`);

beforeAll(async () => {
  escenario = await prepararAnioPorCerrar(entorno, 'reaperturadelanio');
  await enlazar(escenario, 'capital_del_propietario', '3.1');
  await cerrarLosMeses(propietario());
});

describe('qué año toca y cuál se puede reabrir', () => {
  it('antes de cerrar toca 2026 y no hay nada que reabrir; un año abierto no se reabre', async () => {
    expect(await lista()).toMatchObject({ ejercicioPorCerrar: 2026, ejercicioReabrible: null });
    expect((await reabrir()).cuerpo.error.codigo).toBe('ejercicio_no_esta_cerrado');
  });
});

describe('reabrir el año', () => {
  it('pide motivo y su propio permiso', async () => {
    expect((await cerrarAnio(propietario(), 2026)).estado).toBe(200);
    const usuario = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Mario',
      apellidos: 'Lopez',
      permisos: ['contabilidad.ejercicios.cerrar'],
    });

    expect((await reabrir('  ')).estado).toBe(400);
    const sinPermiso = await usuario.post(`${RUTA_DE_EJERCICIOS}/2026/reabrir`, { motivo: 'Sin permiso' });

    expect(sinPermiso.estado).toBe(403);
    expect(await lista()).toMatchObject({ ejercicioPorCerrar: null, ejercicioReabrible: 2026 });
  });

  it('anula la partida de cierre y el traslado, deja el 13 abierto y lo audita', async () => {
    const respuesta = await reabrir();

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.partidasAnuladas).toHaveLength(2);
    expect(respuesta.cuerpo.reversasEnAjustes).toEqual([]);
    expect(await estados()).toEqual(['cierre:anulada', 'traslado:anulada']);
    expect(await lista()).toMatchObject({
      ejercicioPorCerrar: 2026,
      ejercicioReabrible: null,
      ultimoCerrado: { ejercicio: 2026, mes: 12 },
    });
    const [constancia] = await consultar<{ motivo_de_anulacion: string }>(
      'select motivo_de_anulacion from contabilidad.cierres_de_ejercicio where empresa_id = $1',
      [escenario.cuenta.empresaId],
    );
    expect(constancia?.motivo_de_anulacion).toBe('Falta una factura de diciembre');
    const auditoria = await consultar<{ recurso: string; accion: string }>(
      `select recurso, accion from core.auditoria
        where empresa_id = $1 and accion in ('anular', 'reabrir') and motivo = 'Falta una factura de diciembre'
        order by recurso`,
      [escenario.cuenta.empresaId],
    );
    expect(auditoria.map((a) => `${a.recurso}:${a.accion}`)).toEqual([
      'contabilidad.partidas:anular',
      'contabilidad.partidas:anular',
      'contabilidad.periodos:reabrir',
    ]);
  });

  it('ya abierto el año, se reabre diciembre y se vuelve a cerrar todo', async () => {
    expect((await reabrirMes(propietario(), 12)).estado).toBe(200);
    const sinDiciembre = await cerrarAnio(propietario(), 2026);
    expect(sinDiciembre.cuerpo.error.codigo).toBe('meses_sin_cerrar');
    const cierre = await propietario().post(`${RUTA_DE_PERIODOS}/2026/12/revision`);
    await propietario().post(`${RUTA_DE_PERIODOS}/2026/12/cerrar`, { huella: cierre.cuerpo.huella, motivo: 'Listo' });

    const otra = await cerrarAnio(propietario(), 2026);

    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(200);
    expect(await estados()).toEqual([
      'cierre:anulada',
      'cierre:contabilizada',
      'traslado:anulada',
      'traslado:contabilizada',
    ]);
  });

  it('con un mes del año siguiente cerrado, primero se reabre ese mes', async () => {
    const revision = await propietario().post(`${RUTA_DE_PERIODOS}/2027/1/revision`);
    const enero = await propietario().post(`${RUTA_DE_PERIODOS}/2027/1/cerrar`, {
      huella: revision.cuerpo.huella,
      motivo: 'Listo',
    });
    expect(enero.estado, JSON.stringify(enero.cuerpo)).toBe(200);

    expect((await reabrir()).cuerpo.error.codigo).toBe('solo_se_reabre_el_ultimo');
    const reapertura = await propietario().post(`${RUTA_DE_PERIODOS}/2027/1/reabrir`, { motivo: 'Para corregir 2026' });
    expect(reapertura.estado, JSON.stringify(reapertura.cuerpo)).toBe(200);
    expect((await reabrir()).estado).toBe(200);
  });

  it('con 2026 sin cerrar, enero de 2027 no va al Mayor y el Diario pide la confirmación', async () => {
    const revision = await propietario().post(`${RUTA_DE_PERIODOS}/2027/1/revision`);
    await propietario().post(`${RUTA_DE_PERIODOS}/2027/1/cerrar`, {
      huella: revision.cuerpo.huella,
      motivo: 'Listo',
    });
    const imprimir = async (libro: string, hastaMes = 1, confirma = false) =>
      (
        await propietario().post('/api/contabilidad/impresiones', {
          libro,
          ejercicio: 2027,
          desdeMes: 1,
          hastaMes,
          confirmaDiarioAntesDelCierre: confirma,
        })
      ).cuerpo.error?.codigo;

    expect(await imprimir('mayor')).toBe('ejercicio_anterior_sin_cerrar_para_imprimir');
    expect(await imprimir('diario')).toBe('confirme_diario_antes_del_cierre');
    expect(await imprimir('estados_financieros', 12)).toBe('estados_del_anio_hasta_el_cierre');
  });
});
