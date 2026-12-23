/**
 * CT-ORI-f, P-2: con la apertura armada y Contabilidad apagada la carga inicial no se reabre; y al volver a activarla,
 * si quedó sin armar, la revisión del mes lo avisa. Las pruebas van en orden y comparten la empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { guardarSaldo } from './soporte/apertura-por-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  cargarSaldosIniciales,
  empresaConModulosDeApertura,
  iniciarContabilidadDeApertura,
  RUTA_DE_INICIO,
} from './soporte/escenario-de-apertura-api.js';
import * as carga from './soporte/escenario-de-carga-y-modulos.js';
import { revisar } from './soporte/escenario-de-cierre-mensual.js';

const SALIDA = 'Si no se puede porque ya hay partidas contabilizadas, devuelva a la carga inicial la fecha que tenía.';
const entorno = usarEntornoApi();
let e: carga.EmpresaConApertura;

const corregirElSaldo = async (saldo: string) =>
  carga.esperar(await guardarSaldo(e.propietario, e.pagos.cuentaBancariaId, saldo));

const avisoSinArmar = async () => {
  const revision = await revisar(e.propietario, 1);
  return revision.hallazgos.find(({ codigo }: { codigo: string }) => codigo === 'apertura_sin_armar');
};

const reabrirApagada = () => carga.rechazada(e, 'carga_con_apertura_armada', () => carga.reabrir(e));

beforeAll(async () => {
  e = await carga.empresaConApertura(entorno, 'ctcargaapagada');
});

describe('reabrir la carga con la apertura armada', () => {
  it('con Contabilidad apagada se rechaza y no cambia nada', async () => {
    await carga.apagar(entorno, e, 'contabilidad');

    const mensaje = await reabrirApagada();

    expect(mensaje).toBe(
      'La contabilidad ya armó su apertura con los saldos de esta carga inicial y el módulo Contabilidad está ' +
        'apagado, por eso la carga no se puede reabrir. Pida a soporte que active Contabilidad. Después reabra la ' +
        'carga, corrija los saldos y vuelva a cerrarla. Al terminar, el módulo se puede apagar de nuevo.',
    );
    await carga.encender(entorno, e, 'contabilidad');
  });

  it('la salida completa cuadra: activar, reabrir, corregir, cerrar y apagar', async () => {
    carga.esperar(await carga.reabrir(e));
    await corregirElSaldo('1600.00');
    carga.esperar(await carga.cerrar(e));

    expect(await carga.saldoDe(e, e.cuentas.banco)).toBe('1600.00');
    const cuadratura = carga.esperar(
      await e.propietario.get('/api/contabilidad/reportes/cuadraturas?corte=2026-01-31'),
    );
    expect(cuadratura.diferencias.filter(({ cuentaId }: { cuentaId: string }) => cuentaId === e.cuentas.banco)).toEqual(
      [],
    );
    await carga.apagar(entorno, e, 'contabilidad');
    await reabrirApagada();
  });
});

/** Bancos no deja cambiar la fecha de la carga con saldos cargados a la anterior. */
const borrarElSaldoDeBancos = async () =>
  carga.esperar(
    await e.propietario.delete(`/api/bancos/saldos-iniciales/${e.pagos.cuentaBancariaId}`, {
      motivo: 'Cambiar la fecha',
    }),
    204,
  );

describe('Contabilidad apagada con la carga ya reabierta', () => {
  it('se corrige, cierra, reabre y cierra; al activarla se avisa que falta armarla', async () => {
    await carga.encender(entorno, e, 'contabilidad');
    carga.esperar(await carga.reabrir(e));
    await carga.apagar(entorno, e, 'contabilidad');
    await corregirElSaldo('1700.00');
    carga.esperar(await carga.cerrar(e));
    carga.esperar(await carga.reabrir(e));
    carga.esperar(await carga.cerrar(e));
    await carga.encender(entorno, e, 'contabilidad');

    expect(await carga.iniciadaEn(e)).toBeNull();
    expect(await avisoSinArmar()).toMatchObject({ nivel: 'aviso' });
    carga.esperar(await carga.armar(e));

    expect(await carga.saldoDe(e, e.cuentas.banco)).toBe('1700.00');
    expect(await avisoSinArmar()).toBeUndefined();
  });

  it('si cambió la fecha de la carga, «desde la carga» no se arma con la vieja', async () => {
    carga.esperar(await carga.reabrir(e));
    await borrarElSaldoDeBancos();
    await carga.apagar(entorno, e, 'contabilidad');
    carga.esperar(await carga.fecharLaCarga(e, '2026-02-01'));
    carga.esperar(await carga.cerrar(e));
    await carga.encender(entorno, e, 'contabilidad');

    const rechazo = carga.esperar(await carga.armar(e), 400);
    expect(rechazo.error.codigo).toBe('inicio_invalido');
    expect(rechazo.error.mensaje).toBe(
      'La contabilidad empieza el 01/01/2026 pero la carga inicial, el 01/02/2026: corrija el inicio de la ' +
        `contabilidad. ${SALIDA}`,
    );
    carga.esperar(await iniciarContabilidadDeApertura(e, { fecha: '2026-02-01' }));

    expect(await carga.iniciadaEn(e)).not.toBeNull();
  });

  it('con un inicio «posterior» que la carga alcanzó, tampoco, y el mensaje dice la salida', async () => {
    carga.esperar(await iniciarContabilidadDeApertura(e, { caso: 'posterior', fecha: '2026-07-01' }));
    carga.esperar(await carga.reabrir(e));
    await carga.apagar(entorno, e, 'contabilidad');
    carga.esperar(await carga.fecharLaCarga(e, '2026-07-01'));
    carga.esperar(await carga.cerrar(e));
    await carga.encender(entorno, e, 'contabilidad');

    const rechazo = carga.esperar(await carga.armar(e), 400);
    expect(rechazo.error.mensaje).toBe(
      'La contabilidad empieza el 01/07/2026 y la carga inicial es del 01/07/2026: «Desde una fecha posterior» debe ' +
        'ser después de ella. En «Inicio de la contabilidad» elija «Desde el inicio de la empresa en Arrancar»; con la ' +
        `carga cerrada podrá elegir otra fecha posterior. ${SALIDA}`,
    );
    carga.esperar(await iniciarContabilidadDeApertura(e, { fecha: '2026-07-01' }));

    expect(await carga.iniciadaEn(e)).not.toBeNull();
  });
});

const fechaDeLaCarga = async (): Promise<string> =>
  carga.esperar(await e.propietario.get(`/api/empresas/${e.empresaId}/carga-inicial`)).fechaDeInicio;

describe('con Contabilidad activa e inicio «posterior», la carga se mueve hasta alcanzarlo', () => {
  it.each(['2026-09-01', '2026-10-01'])(
    'al %s: el cambio se rechaza con su salida y, al seguirla, se arma',
    async (fecha) => {
      carga.esperar(await iniciarContabilidadDeApertura(e, { caso: 'posterior', fecha: '2026-09-01' }));
      carga.esperar(await carga.reabrir(e));
      const rechazo = carga.esperar(await carga.fecharLaCarga(e, fecha), 422);
      expect(rechazo.error.codigo).toBe('fecha_de_inicio_con_contabilidad_empezada');
      carga.esperar(await iniciarContabilidadDeApertura(e, { fecha: await fechaDeLaCarga() }));
      carga.esperar(await carga.fecharLaCarga(e, fecha));

      const revision = await carga.revisionDeLaCarga(e);
      expect(revision.hallazgos.map(({ codigo }: { codigo: string }) => codigo)).toContain(
        'inicio_distinto_de_la_carga',
      );
      expect(carga.esperar(await carga.cerrar(e), 400).error.codigo).toBe('inicio_invalido');
      carga.esperar(await iniciarContabilidadDeApertura(e, { fecha }));
      carga.esperar(await carga.cerrar(e));

      expect((await e.propietario.get(RUTA_DE_INICIO)).cuerpo.iniciadaEn).not.toBeNull();
      carga.esperar(await carga.reabrir(e));
      carga.esperar(await carga.fecharLaCarga(e, '2026-01-01'));
      carga.esperar(await iniciarContabilidadDeApertura(e, { fecha: '2026-01-01' }));
      carga.esperar(await carga.cerrar(e));
    },
  );
});

describe('permitido y protección en la base', () => {
  it('sin contabilidad iniciada, y con la apertura cancelada, se reabre aunque esté apagada', async () => {
    const sin = await empresaConModulosDeApertura(entorno, 'ctcargasininicio');
    await cargarSaldosIniciales(sin);
    carga.esperar(await carga.cerrar(sin));
    await carga.apagar(entorno, sin, 'contabilidad');

    carga.esperar(await carga.reabrir(sin));
  });

  it('la función no la ejecuta nadie más y el disparador es diferido', async () => {
    const [funcion] = await comoPropietario(
      `select p.prosecdef as definer,
         has_function_privilege('arrancar_app', p.oid, 'execute') as app,
         exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  where a.grantee = 0) as publico,
         t.tgdeferrable as diferible, t.tginitdeferred as diferido
       from pg_proc p join pg_trigger t on t.tgfoid = p.oid
      where p.proname = 'proteger_carga_con_apertura'`,
      [],
    );

    expect(funcion).toEqual({ definer: true, app: false, publico: false, diferible: true, diferido: true });
  });
});
