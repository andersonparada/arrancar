/**
 * CT-ORI-c: la salida (reabrir la carga, corregir y cerrarla) cuadra, el borrado completo de la empresa sigue funcionando,
 * las funciones de los disparadores quedan cerradas y la puesta en uso registrada tarde y quitada no se cuenta dos veces.
 */
import { describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUbicaciones } from './soporte/escenario-de-activos.js';
import * as auxiliar from './soporte/escenario-de-apertura-de-activos.js';
import * as apertura from './soporte/escenario-de-hechos-de-la-apertura.js';
import { recibirDeOrigen } from './soporte/orden-de-activos-de-origen.js';
import { hoyEnGuatemala } from './soporte/hoy.js';

const entorno = usarEntornoApi();
const { exigir, saldoAl, diferencias } = auxiliar;

/** Una empresa con una baja, un activo en uso y uno de origen, todos recogidos por la apertura. */
async function protegida(usuario: string) {
  const empresa = await apertura.empresaDesdeMarzo(entorno, usuario);
  const conBaja = await apertura.enUsoDesdeAbril(empresa, '1200.00');
  const enUso = await apertura.enUsoDesdeAbril(empresa, '600.00');
  const { localidadId } = await crearUbicaciones(empresa.cuenta);
  const origen = await recibirDeOrigen(empresa.cuenta, localidadId);
  const bajaId = await apertura.darDeBaja(empresa, conBaja, '2026-04-20');
  await apertura.iniciar(empresa, 'Plantaciones productivas');
  await auxiliar.armarApertura(empresa);
  return { empresa, bajaId, enUso, origen };
}

describe('la salida: reabrir la carga, corregir y cerrarla', () => {
  it('deja deshacer los tres y la apertura nueva cuadra', async () => {
    const { empresa, bajaId, enUso, origen } = await protegida('hechossalida');
    expect(await saldoAl(empresa.cuentas.activo, apertura.INICIO)).toBe(560_000);
    await apertura.reabrirCarga(empresa);

    exigir(await apertura.anularBaja(empresa, bajaId));
    exigir(await apertura.quitarDeUso(empresa, enUso));
    await origen.anular();
    await apertura.cerrarCarga(empresa);

    expect(await diferencias(empresa, apertura.INICIO)).toEqual([]);
    expect(await saldoAl(empresa.cuentas.activo, apertura.INICIO)).toBe(120_000);
    expect(await saldoAl(empresa.cuentas.obra, apertura.INICIO)).toBe(60_000);
  });
});

describe('el borrado completo de la empresa', () => {
  it('borra también lo protegido', async () => {
    const { empresa, origen } = await protegida('hechosborrado');

    await comoPropietario('delete from core.empresas where id = $1', [empresa.cuenta.empresaId]);

    const quedan = await comoPropietario('select 1 from activos_fijos.activos where id = $1', [origen.activoId]);
    expect(quedan).toEqual([]);
  });
});

describe('las funciones y los disparadores', () => {
  it('nadie más ejecuta las funciones; las de los disparadores corren como su dueño', async () => {
    const funciones = await comoPropietario<{ nombre: string; dueno: boolean; publico: boolean; app: boolean }>(
      `select p.proname as nombre, p.prosecdef as dueno,
         exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0) as publico,
         has_function_privilege('arrancar_app', p.oid, 'execute') as app
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'contabilidad' and p.proname like any (array['%_de_la_apertura', 'exigir_fuera_%'])
        and p.proname <> 'proteger_mes_de_la_apertura'
      order by p.proname`,
      [],
    );
    const disparadores = await comoPropietario<{ diferido: boolean }>(
      `select tgdeferrable as diferido from pg_trigger
        where tgname like 'contabilidad\\_proteger\\_%\\_de\\_la\\_apertura' and tgname not like '%_mes_%'`,
      [],
    );

    const cerrada = (nombre: string, dueno: boolean) => ({ nombre, dueno, publico: false, app: false });
    expect(funciones).toEqual([
      cerrada('exigir_fuera_de_la_apertura', false),
      cerrada('proteger_alta_de_la_apertura', true),
      cerrada('proteger_baja_de_la_apertura', true),
      cerrada('proteger_compra_de_la_apertura', true),
      cerrada('proteger_uso_de_la_apertura', true),
    ]);
    expect(disparadores).toEqual(Array.from({ length: 4 }, () => ({ diferido: false })));
  });
});

/**
 * Con el reloj del servidor en el 5 de abril: el evento de la capitalización lleva esa fecha y, al enlazar las cuentas,
 * no arma una partida de hoy que repita lo que ya trae la apertura.
 */
async function compradoEnAbril(empresa: auxiliar.EmpresaDeApertura): Promise<string> {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-05T18:00:00Z') });
  try {
    return await auxiliar.activoCon(empresa, { fecha: '2026-04-05', monto: '1000.00' });
  } finally {
    vi.useRealTimers();
  }
}

describe('una puesta en uso registrada tarde y quitada con su mes ya cerrado', () => {
  it('al rearmar la apertura no queda su reversa: el activo sigue una sola vez en construcciones', async () => {
    const empresa = await apertura.empresaDesdeMarzo(entorno, 'hechosreversa');
    const obra = await compradoEnAbril(empresa);
    await apertura.iniciar(empresa);
    await auxiliar.armarApertura(empresa);
    const { propietario } = empresa.cuenta;
    const uso = { fechaDeInicioDeUso: '2026-04-15', porcentajeFiscal: '20.00', vidaUtilContableMeses: 12 };
    exigir(await propietario.post(`/api/activos-fijos/activos/${obra}/poner-en-uso`, uso));
    const junio = '/api/contabilidad/periodos/2026/6';
    const revision = await propietario.post(`${junio}/revision`);
    exigir(
      await propietario.post(`${junio}/cerrar`, { huella: revision.cuerpo.huella, motivo: 'Sin revisar lo demás' }),
    );
    exigir(await apertura.quitarDeUso(empresa, obra));
    exigir(await propietario.post(`${junio}/reabrir`, { motivo: 'Rearmar la apertura' }));

    await apertura.reabrirCarga(empresa);
    await apertura.cerrarCarga(empresa);

    const hoy = hoyEnGuatemala();
    expect(await diferencias(empresa, hoy)).toEqual([]);
    expect(await saldoAl(empresa.cuentas.obra, hoy)).toBe(100_000);
    expect(await saldoAl(empresa.cuentas.activo, hoy)).toBe(0);
  });
});
