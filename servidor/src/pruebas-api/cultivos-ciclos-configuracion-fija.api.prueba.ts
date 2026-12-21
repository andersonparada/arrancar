/**
 * CU-8, respuesta del 2026-12-21 (decisión 3): la configuración de cosechas que copia el ciclo se fija una sola vez, de
 * vacía a llena, y no cambia ni vuelve a vacío, aunque la sentencia la mande `arrancar_app`.
 */
import type pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionQueSeDeshace } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let cicloId = '';

const FIJAR = `update cultivos.ciclos set coproducto_aparte = 'valor_neto', subproducto_aparte = 'sin_valor',
  sin_produccion_esperada = 'bloquear' where id = $1`;

/** Corre como `arrancar_app` en la empresa del escenario; todo se deshace al terminar. */
const comoApp = <T>(consulta: (conexion: pg.Client) => Promise<T>) =>
  enTransaccionQueSeDeshace({ cuentaId: escenario.cuenta.cuentaId }, async (conexion) => {
    await conexion.query(`select set_config('app.empresa_id', $1, true), set_config('app.alcance_total', $2, true)`, [
      escenario.cuenta.empresaId,
      'empresas.localidades',
    ]);
    return consulta(conexion);
  });

const fijar = (conexion: pg.Client) => conexion.query(FIJAR, [cicloId]);

const fallo = async (consulta: (conexion: pg.Client) => Promise<unknown>) => {
  try {
    await comoApp(consulta);
    return null;
  } catch (error) {
    return (error as pg.DatabaseError).code ?? 'sin_codigo';
  }
};

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariocfgfija');
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: 'CF-FIJA', uso: 'cultivo_anual' });
  const creado = await escenario.cuenta.propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: 'FIJA-1' }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  cicloId = creado.cuerpo.id as string;
});

describe('la configuración copiada en el ciclo', () => {
  it('se fija una vez, de vacía a llena', async () => {
    const filas = await comoApp(async (conexion) => {
      await fijar(conexion);
      return conexion.query('select coproducto_aparte, sin_produccion_esperada from cultivos.ciclos where id = $1', [
        cicloId,
      ]);
    });

    expect(filas.rows[0]).toEqual({ coproducto_aparte: 'valor_neto', sin_produccion_esperada: 'bloquear' });
  });

  it('no deja cambiar un valor ya fijado', async () => {
    const codigo = await fallo(async (conexion) => {
      await fijar(conexion);
      await conexion.query(`update cultivos.ciclos set sin_produccion_esperada = 'avisar' where id = $1`, [cicloId]);
    });

    expect(codigo).toBe('P0001');
  });

  it('no deja volver a vacío lo fijado', async () => {
    const codigo = await fallo(async (conexion) => {
      await fijar(conexion);
      await conexion.query(
        `update cultivos.ciclos set coproducto_aparte = null, subproducto_aparte = null, sin_produccion_esperada = null
          where id = $1`,
        [cicloId],
      );
    });

    expect(codigo).toBe('P0001');
  });

  it('otros cambios del ciclo no se ven afectados', async () => {
    const codigo = await fallo(async (conexion) => {
      await fijar(conexion);
      await conexion.query(`update cultivos.ciclos set observaciones = 'ok' where id = $1`, [cicloId]);
    });

    expect(codigo).toBeNull();
  });
});
