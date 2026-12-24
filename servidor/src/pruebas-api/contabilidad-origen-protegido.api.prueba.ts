/**
 * CT-ORI: el mes de depreciación que recogió la apertura no se reabre (aun con Contabilidad apagada) y la segunda defensa
 * no deshace un origen con costo asignado. Las pruebas de la apertura comparten la cuenta y van en orden.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeSiembras, type EscenarioDeSiembras } from './soporte/escenario-de-ciclos.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { recibirActivo } from './soporte/recibir-activo.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;

const propietario = () => e.cuenta.propietario;
const depreciacion = (mes: string) => `/api/activos-fijos/depreciacion/${mes}`;
const siguienteMes = async () =>
  (await propietario().get('/api/activos-fijos/depreciacion')).cuerpo.siguienteMes as string;

async function cerrar(mes: string): Promise<void> {
  const revision = await propietario().get(`${depreciacion(mes)}/revision`);
  const cierre = await propietario().post(`${depreciacion(mes)}/cerrar`, { huella: revision.cuerpo.huella });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
}

const reabrir = (mes: string) => propietario().post(`${depreciacion(mes)}/reabrir`, { motivo: 'Falta el flete' });

async function exigirQueReabra(mes: string): Promise<void> {
  const respuesta = await reabrir(mes);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/**
 * Deja la apertura armada ahora (`null`: cancelada), con la contabilidad iniciada desde `fecha`. La hora es la de la
 * aplicación, la misma de `cerrado_en` (la del contenedor de la base puede ir corrida).
 */
const armarApertura = (armada: boolean, fecha = '2026-12-01') =>
  comoPropietario(
    `update contabilidad.inicios set fecha = $2, iniciada_en = $3::timestamptz,
            modulos_de_la_apertura = '{activos-fijos,bancos,caja-chica,cuentas-por-liquidar,cuentas-por-pagar,cultivos,inventarios}'::text[],
            caso = case when $2::date > date '2026-09-01' then 'posterior' else 'desde_la_carga' end,
            iniciada_por = case when $3::timestamptz is not null then (select id from core.usuarios where usuario = $4) end
      where empresa_id = $1`,
    [e.cuenta.empresaId, fecha, armada ? new Date() : null, e.cuenta.usuario],
  );

async function iniciarContabilidad(): Promise<void> {
  // El activo es de septiembre: la carga inicial no puede ser posterior. La fecha se mueve luego en `armarApertura`.
  await fijarElInicioDeLaEmpresa(e.cuenta, '2026-09-01');
  const inicio = await propietario().put('/api/contabilidad/inicio', {
    ...{ fecha: '2026-09-01', caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  for (const [codigo, nombre, tipo] of [
    ['1', 'Activo', 'balance'],
    ['2', 'Gastos', 'resultados'],
  ]) {
    const mayor = { codigo, nombre, tipo, esDeDetalle: false, naturaleza: 'deudora' };
    expect((await propietario().post('/api/contabilidad/cuentas', mayor)).estado).toBe(201);
  }
  const cuentas = [
    ['gasto_de_depreciacion', { codigo: '2.4', nombre: 'Depreciación', resultados: true }],
    ['depreciacion_acumulada', { codigo: '1.8', nombre: 'Depreciación acumulada' }],
  ] as const;
  for (const [rol, cuenta] of cuentas) {
    const cuentaId = await crearCuentaDeDetalle(propietario(), cuenta);
    const enlace = await propietario().put(`/api/contabilidad/enlaces/${rol}`, { llave: null, cuentaId });
    expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  }
}

const moduloContabilidad = () => `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/contabilidad`;

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'aperturaprotegida', ['activos-fijos', 'contabilidad']);
  await recibirActivo(e, { origenId: randomUUID(), descripcion: 'Tractor', costoCentavos: 15_000_000 });
});

describe('reabrir un mes de depreciación', () => {
  it('sin la contabilidad iniciada, se reabre', async () => {
    const mes = await siguienteMes();
    await cerrar(mes);

    await exigirQueReabra(mes);
  });

  it('el que recogió la apertura no, tampoco con Contabilidad apagada; con la apertura cancelada, sí', async () => {
    await iniciarContabilidad();
    // El inicio queda después del mes que se cierra: sin apertura armada, ese cierre no lleva partida.
    await armarApertura(false);
    const mes = await siguienteMes();
    await cerrar(mes);
    await armarApertura(true);

    const conContabilidad = await reabrir(mes);
    await entorno.soporte.delete(moduloContabilidad());
    const sinContabilidad = await reabrir(mes);
    await entorno.soporte.put(moduloContabilidad());

    for (const respuesta of [conContabilidad, sinContabilidad]) {
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
      expect(respuesta.cuerpo.error.codigo).toBe('mes_en_la_apertura');
      expect(respuesta.cuerpo.error.mensaje).toContain(
        `La depreciación de ${mes.slice(5, 7)}/${mes.slice(0, 4)} es anterior al inicio de la contabilidad`,
      );
    }

    await armarApertura(false);
    await exigirQueReabra(mes);
  });

  it('un cierre registrado tarde, con su partida, se reabre aunque la apertura se vuelva a armar', async () => {
    await armarApertura(true);
    const mes = await siguienteMes();
    await cerrar(mes);
    await armarApertura(true);
    const [partidas] = await comoPropietario<{ n: string }>(
      "select count(*) n from contabilidad.partidas where empresa_id = $1 and estado = 'contabilizada'",
      [e.cuenta.empresaId],
    );
    expect(Number(partidas?.n)).toBeGreaterThan(0);

    await exigirQueReabra(mes);
  });

  it('un mes posterior al inicio se reabre', async () => {
    const mes = await siguienteMes();
    await cerrar(mes);
    await armarApertura(true, mes);

    await exigirQueReabra(mes);
  });

  it('la función del disparador es del dueño, sin execute para public ni para la aplicación', async () => {
    const [funcion] = await comoPropietario<{ segura: boolean; app: boolean; disparadores: string }>(
      `select p.prosecdef segura, has_function_privilege('arrancar_app', p.oid, 'execute') app,
              (select count(*) from pg_trigger t where t.tgfoid = p.oid) disparadores
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'contabilidad' and p.proname = 'proteger_mes_de_la_apertura'`,
      [],
    );

    expect(funcion).toMatchObject({ segura: true, app: false, disparadores: '1' });
  });
});

describe('la segunda defensa con PostgreSQL', () => {
  const registrar = async (nombre: string, version: number, datos: object) => {
    const id = randomUUID();
    await comoPropietario(
      `insert into core.registro_de_eventos (id, cuenta_id, empresa_id, nombre, version, datos, ocurrido_en)
       values ($1, $2, $3, $4, $5, $6::jsonb, now())`,
      [id, e.cuenta.cuentaId, e.cuenta.empresaId, nombre, version, JSON.stringify(datos)],
    );
    return id;
  };
  const reprocesar = async () => {
    const respuesta = await propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {});
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  };
  const hechoDe = async (eventoId: string) =>
    (
      await comoPropietario<{ estado: string; error_codigo: string | null }>(
        'select estado, error_codigo from contabilidad.hechos where evento_id = $1',
        [eventoId],
      )
    )[0];

  it('la anulación de un documento con costo vigente queda con error hasta anular la asignación', async () => {
    const documentoId = randomUUID();
    const asignacionId = randomUUID();
    await registrar('cultivos.costo_asignado', 1, { asignacionId, origenDocumentoId: documentoId });
    const baja = await registrar('libro-de-compras.documento_anulado', 2, {
      ...{ documentoId, causa: 'error_de_captura', fecha: '2026-12-10', periodoDeclarado: false },
    });

    await reprocesar();

    expect(await hechoDe(baja)).toMatchObject({ estado: 'con_error', error_codigo: 'origen_con_costo_asignado' });

    await registrar('cultivos.asignacion_anulada', 1, { asignacionId, fecha: '2026-12-11' });
    await reprocesar();

    expect((await hechoDe(baja))?.error_codigo).toBeNull();
  });
});

describe('un mes cerrado en cero antes del inicio', () => {
  beforeAll(async () => {
    e = await armarEscenarioDeSiembras(entorno, 'aperturaencero', ['activos-fijos', 'contabilidad']);
    // Un centavo de costo: la cuota del mes redondea a cero.
    await recibirActivo(e, { origenId: randomUUID(), descripcion: 'Estaca', costoCentavos: 1 });
  });

  it('tampoco se reabre: podría recoger un activo registrado tarde', async () => {
    await iniciarContabilidad();
    await armarApertura(false);
    const mes = await siguienteMes();
    await cerrar(mes);
    await armarApertura(true);
    const [cierre] = await comoPropietario<{ total: string }>(
      'select total_contable total from activos_fijos.cierres where empresa_id = $1',
      [e.cuenta.empresaId],
    );
    expect(Number(cierre?.total)).toBe(0);

    const respuesta = await reabrir(mes);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('mes_en_la_apertura');
  });
});
