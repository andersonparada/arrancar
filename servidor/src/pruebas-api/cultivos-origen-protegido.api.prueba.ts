/**
 * CT-ORI: con Cultivos apagado nadie escucha sus vetos, así que la base impide anular, cambiar o eliminar el documento o
 * el movimiento con un costo asignado, y reabrir un mes de Activos fijos con cargos vigentes.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '../modulos/core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  registrarEgreso,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { RUTA_DOCUMENTOS, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { recibirActivo } from './soporte/recibir-activo.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let cicloId: string;

const propietario = () => propietarioDe(e);
const rutaDeModulo = () => `/api/plataforma/cuentas/${e.siembras.cuenta.cuentaId}/modulos/cultivos`;

async function encenderCultivos(): Promise<void> {
  const respuesta = await entorno.soporte.put(rutaDeModulo());
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
}

async function apagarCultivos(): Promise<void> {
  const respuesta = await entorno.soporte.delete(rutaDeModulo());
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
}

async function asignar(origen: 'linea_de_compra' | 'movimiento_bancario', origenId: string): Promise<string> {
  const cuerpo = cuerpoDeAsignacion(e, { origen, origenId, cicloId, monto: '100' });
  const creada = await propietario().post(RUTA_DE_ASIGNACIONES, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

const anularAsignacion = (id: string) =>
  propietario().post(`${RUTA_DE_ASIGNACIONES}/${id}/anular`, { motivo: 'Ciclo equivocado' });

/** Una factura con costo asignado, con Cultivos ya apagado. */
async function facturaAsignada() {
  await encenderCultivos();
  const factura = await registrarFactura(e);
  const asignacionId = await asignar('linea_de_compra', factura.lineaId);
  await apagarCultivos();
  return { ...factura, asignacionId };
}

async function egresoAsignado() {
  await encenderCultivos();
  const movimientoId = await registrarEgreso(e, '300.00');
  const asignacionId = await asignar('movimiento_bancario', movimientoId);
  await apagarCultivos();
  return { movimientoId, asignacionId };
}

const anularDocumento = (documentoId: string, cliente = propietario()) =>
  cliente.post(`${RUTA_DOCUMENTOS}/${documentoId}/anular`, { causa: 'error_de_captura', motivo: 'Mal digitado' });
const estadoDe = async (documentoId: string) =>
  (
    await comoPropietario<{ estado: string }>('select estado from libro_de_compras.documentos where id = $1', [
      documentoId,
    ])
  )[0]?.estado;

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'origenprotegido', ['bancos', 'activos-fijos']);
  cicloId = await nuevoCicloDe(e);
});

afterAll(() => vi.restoreAllMocks());

describe('un documento del libro con costo asignado y Cultivos apagado', () => {
  it('no se anula; con la asignación anulada, sí', async () => {
    const { documentoId, asignacionId } = await facturaAsignada();

    const rechazada = await anularDocumento(documentoId);

    expect(rechazada.estado, JSON.stringify(rechazada.cuerpo)).toBe(422);
    expect(rechazada.cuerpo.error.codigo).toBe('documento_con_asignaciones');
    expect(rechazada.cuerpo.error.mensaje).toContain('Anule primero la asignación en Cultivos');
    expect(await estadoDe(documentoId)).toBe('vigente');

    await encenderCultivos();
    await anularAsignacion(asignacionId);
    await apagarCultivos();
    expect((await anularDocumento(documentoId)).estado).toBe(200);
  });

  it('no se elimina, ni con la asignación anulada: mensaje propio', async () => {
    const { documentoId, asignacionId } = await facturaAsignada();

    const vigente = await propietario().delete(`${RUTA_DOCUMENTOS}/${documentoId}`);
    await encenderCultivos();
    await anularAsignacion(asignacionId);
    await apagarCultivos();
    const anulada = await propietario().delete(`${RUTA_DOCUMENTOS}/${documentoId}`);

    for (const respuesta of [vigente, anulada]) {
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(409);
      expect(respuesta.cuerpo.error.mensaje).toContain('El documento tiene costos asignados a cultivos');
    }
  });

  it('su línea no se marca como inventario', async () => {
    const { documentoId, lineaId } = await facturaAsignada();
    await comoPropietario("update libro_de_compras.lineas_de_documento set tipo = 'bien' where id = $1", [lineaId]);
    const operador = await operadorDeLaCuenta(e.siembras.cuenta);

    const marcar = mediador.enviar(operador, 'libro-de-compras.cambiar_marca_de_inventario', {
      ...{ lineaId, documentoId, esInventario: true, motivo: 'Devuelta a la bandeja' },
    });

    await expect(marcar).rejects.toThrow();
    const [linea] = await comoPropietario<{ es_inventario: boolean }>(
      'select es_inventario from libro_de_compras.lineas_de_documento where id = $1',
      [lineaId],
    );
    expect(linea?.es_inventario).toBe(false);
  });

  it('quien no ve la localidad del ciclo recibe el mismo rechazo, sin ciclo ni montos', async () => {
    const { documentoId } = await facturaAsignada();
    const otro = await crearUsuarioConPermisos(entorno, e.siembras.cuenta, {
      nombres: 'Anulasinlocalidad',
      apellidos: 'Origen',
      permisos: ['libro-de-compras.documentos.anular'],
    });

    const respuesta = await anularDocumento(documentoId, otro);

    expect(respuesta.cuerpo.error.codigo).toBe('documento_con_asignaciones');
    expect(respuesta.cuerpo.error.mensaje).not.toMatch(/ASG-|SIE-|100/);
  });
});

describe('un movimiento de Bancos con costo asignado y Cultivos apagado', () => {
  const nota = (movimientoId: string) => `/api/bancos/notas/${movimientoId}`;

  it('no se corrige, reclasifica, anula ni elimina', async () => {
    const { movimientoId } = await egresoAsignado();
    const concepto = await propietario().post('/api/bancos/conceptos', {
      ...{ nombre: 'Otro gasto', aplicaA: 'ambos', actividadDeFlujo: 'operacion', grupoDeFlujo: null },
      ...{ esCargoBancario: false, pideDatosDeIntereses: false, admiteFactura: false, activo: true },
    });

    const corregido = await propietario().put(nota(movimientoId), {
      ...{ tipo: 'debito', fecha: '2026-02-10', monto: '350.00', referencia: 'Flete', beneficiario: 'Transportista' },
      ...{ observaciones: null, cuentaBancariaId: e.cuentaBancariaId, conceptoId: e.conceptoBancarioId },
    });
    const reclasificado = await propietario().post('/api/bancos/notas/reclasificar', {
      movimientoIds: [movimientoId],
      conceptoId: concepto.cuerpo.id,
    });
    const anulado = await propietario().post(`${nota(movimientoId)}/anular`, { motivo: 'Error', fecha: '2026-02-11' });

    for (const respuesta of [corregido, reclasificado, anulado]) {
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
      expect(respuesta.cuerpo.error.codigo).toBe('movimiento_con_asignaciones');
    }
    const eliminado = await propietario().delete(nota(movimientoId), { motivo: 'Error' });
    expect(eliminado.estado, JSON.stringify(eliminado.cuerpo)).toBe(409);
    expect(eliminado.cuerpo.error.mensaje).toContain('El movimiento tiene costos asignados a cultivos');
  });

  it('se concilia y se quita de la conciliación', async () => {
    const { movimientoId } = await egresoAsignado();
    const iniciada = await propietario().post('/api/bancos/conciliaciones', {
      ...{ cuentaBancariaId: e.cuentaBancariaId, anio: 2026, mes: 2 },
    });
    expect(iniciada.estado, JSON.stringify(iniciada.cuerpo)).toBe(201);
    const marcas = `/api/bancos/conciliaciones/${iniciada.cuerpo.id}/marcas`;

    const marcado = await propietario().put(marcas, { movimientoIds: [movimientoId] });
    const desmarcado = await propietario().put(marcas, { movimientoIds: [] });

    expect(marcado.estado, JSON.stringify(marcado.cuerpo)).toBe(200);
    expect(desmarcado.estado, JSON.stringify(desmarcado.cuerpo)).toBe(200);
  });
});

describe('un mes de depreciación con cargos vigentes y Cultivos apagado', () => {
  it('no se reabre: sigue cerrado, sin evento ni auditoría', async () => {
    await encenderCultivos();
    const activoFijoId = await recibirActivo(e.siembras, {
      ...{ origenId: randomUUID(), descripcion: 'Tractor', costoCentavos: 15_000_000 },
    });
    await propietario().get('/api/cultivos/rubros');
    const mes = (await propietario().get('/api/activos-fijos/depreciacion')).cuerpo.siguienteMes as string;
    const revision = await propietario().get(`/api/activos-fijos/depreciacion/${mes}/revision`);
    await propietario().post(`/api/activos-fijos/depreciacion/${mes}/cerrar`, { huella: revision.cuerpo.huella });
    const cargado = await propietario().post('/api/cultivos/cargos-por-depreciacion', {
      ...{ localidadId: e.siembras.localidadId, mes, cargos: [{ activoFijoId }] },
    });
    expect(cargado.estado, JSON.stringify(cargado.cuerpo)).toBe(201);
    await apagarCultivos();
    const rastros = () =>
      comoPropietario<{ eventos: string; auditorias: string }>(
        `select (select count(*) from core.registro_de_eventos where empresa_id = $1 and nombre = 'activos-fijos.depreciacion_reabierta') eventos,
                (select count(*) from core.auditoria where empresa_id = $1 and recurso like 'activos-fijos.%') auditorias`,
        [e.siembras.cuenta.empresaId],
      );
    const antes = await rastros();

    const respuesta = await propietario().post(`/api/activos-fijos/depreciacion/${mes}/reabrir`, { motivo: 'Flete' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('mes_con_cargos_de_depreciacion_de_cultivos');
    expect(respuesta.cuerpo.error.mensaje).toContain(`${mes.slice(5, 7)}/${mes.slice(0, 4)}`);
    const [cierre] = await comoPropietario<{ estado: string }>(
      'select estado from activos_fijos.cierres where empresa_id = $1',
      [e.siembras.cuenta.empresaId],
    );
    expect(cierre?.estado).toBe('cerrado');
    expect(await rastros()).toEqual(antes);
  });
});

describe('la protección en la base', () => {
  it('las cuatro funciones son del dueño, sin execute para public ni para la aplicación', async () => {
    const funciones = await comoPropietario<{ nombre: string; segura: boolean; app: boolean; publico: boolean }>(
      `select p.proname nombre, p.prosecdef segura,
              has_function_privilege('arrancar_app', p.oid, 'execute') app,
              exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0) publico
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'cultivos' and p.proname ~ '^proteger_.*_con_(asignaciones|cargos)$' order by 1`,
      [],
    );

    expect(funciones).toHaveLength(4);
    for (const funcion of funciones) expect(funcion).toMatchObject({ segura: true, app: false, publico: false });
  });

  it('están los disparadores y el de los cargos es diferido', async () => {
    const disparadores = await comoPropietario<{ nombre: string; diferido: boolean }>(
      `select tgname nombre, tginitdeferred diferido from pg_trigger where tgname like 'cultivos\\_proteger\\_%' order by 1`,
      [],
    );

    expect(disparadores.map((d) => [d.nombre, d.diferido])).toEqual([
      ['cultivos_proteger_documento', false],
      ['cultivos_proteger_linea', false],
      ['cultivos_proteger_mes_con_cargos', true],
      ['cultivos_proteger_movimiento', false],
    ]);
  });
});
