import { sql } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../../configuracion.js';
import { definicionesModulos } from '../../../indice.js';
import { bd, grupoConexiones } from '../../base-datos/conexion.js';
import { migrarModulos } from '../../base-datos/migrador.js';
import { correlativos } from './persistencia/correlativos.tablas.js';
import { cuentas } from '../../cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { ContextoEmpresa } from '../aplicacion/contexto-empresa.js';
import {
  ConsultaDentroDeUnaUnidadDeTrabajo,
  ConsultaFueraDeUnidadDeTrabajo,
  ContextoDistintoEnLaTransaccion,
  UnidadDeTrabajoPostgres,
  despuesDeConfirmar,
  siSeDeshace,
  transaccionEnCurso,
} from './unidad-de-trabajo-postgres.js';
import { bdPropietario } from '../../base-datos/sembrado-de-prueba.soporte.js';
import { vaciarTablas } from '../../base-datos/vaciar-tablas.soporte.js';

const unidadDeTrabajo = new UnidadDeTrabajoPostgres(bd);
let enEmpresaA: ContextoEmpresa;
let enEmpresaB: ContextoEmpresa;

class FalloProvocado extends Error {}

async function vaciarComoPropietario(): Promise<void> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  await vaciarTablas(conexion, ['core.cuentas', 'core.usuarios']);
  await conexion.end();
}

function registrarAcceso(contexto: ContextoEmpresa, recurso: string) {
  return transaccionEnCurso().insert(correlativos).values({ empresaId: contexto.empresaId, clave: recurso });
}

function recursosVisibles(): Promise<string[]> {
  return transaccionEnCurso()
    .select({ recurso: correlativos.clave })
    .from(correlativos)
    .then((filas) => filas.map((fila) => fila.recurso).sort());
}

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  await vaciarComoPropietario();

  const [cuenta] = await bd.insert(cuentas).values({ nombre: 'Cuenta de prueba' }).returning();
  const [usuario] = await bd
    .insert(usuarios)
    .values({ usuario: 'prueba', nombres: 'Prueba', hashContrasena: 'x' })
    .returning();
  const [a, b] = await bdPropietario
    .insert(empresas)
    .values([
      { cuentaId: cuenta!.id, nombre: 'Empresa A' },
      { cuentaId: cuenta!.id, nombre: 'Empresa B' },
    ])
    .returning();
  enEmpresaA = { empresaId: a!.id, cuentaId: cuenta!.id, usuarioId: usuario!.id };
  enEmpresaB = { empresaId: b!.id, cuentaId: cuenta!.id, usuarioId: usuario!.id };

  await unidadDeTrabajo.ejecutar(enEmpresaA, async () => void (await registrarAcceso(enEmpresaA, 'de-a')));
  await unidadDeTrabajo.ejecutar(enEmpresaB, async () => void (await registrarAcceso(enEmpresaB, 'de-b')));
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('unidad de trabajo sobre PostgreSQL', () => {
  it('no deja consultar fuera de una unidad de trabajo', () => {
    expect(() => transaccionEnCurso()).toThrow(ConsultaFueraDeUnidadDeTrabajo);
  });

  it('solo muestra las filas de la empresa del contexto, aunque la consulta no filtre', async () => {
    const vistosDesdeA = await unidadDeTrabajo.ejecutar(enEmpresaA, recursosVisibles);
    const vistosDesdeB = await unidadDeTrabajo.ejecutar(enEmpresaB, recursosVisibles);

    expect(vistosDesdeA).toEqual(['de-a']);
    expect(vistosDesdeB).toEqual(['de-b']);
  });

  it('si algo falla, no guarda nada de lo que hizo', async () => {
    const trabajoQueFalla = unidadDeTrabajo.ejecutar(enEmpresaA, async () => {
      await registrarAcceso(enEmpresaA, 'a-medias');
      throw new FalloProvocado();
    });

    await expect(trabajoQueFalla).rejects.toThrow(FalloProvocado);
    expect(await unidadDeTrabajo.ejecutar(enEmpresaA, recursosVisibles)).toEqual(['de-a']);
  });

  it('una unidad anidada con el mismo contexto usa la misma transacción', async () => {
    const [externa, interna] = await unidadDeTrabajo.ejecutar(enEmpresaA, async () => [
      transaccionEnCurso(),
      await unidadDeTrabajo.ejecutar({ ...enEmpresaA }, async () => transaccionEnCurso()),
    ]);

    expect(interna).toBe(externa);
  });

  it('una unidad anidada no puede cambiar de empresa', async () => {
    const cambioDeEmpresa = unidadDeTrabajo.ejecutar(enEmpresaA, () =>
      unidadDeTrabajo.ejecutar(enEmpresaB, recursosVisibles),
    );

    await expect(cambioDeEmpresa).rejects.toThrow(ContextoDistintoEnLaTransaccion);
  });

  it('una unidad anidada no puede ampliar los recursos para asignar ni el alcance', async () => {
    const paraAsignar = unidadDeTrabajo.ejecutar(enEmpresaA, () =>
      unidadDeTrabajo.ejecutar({ ...enEmpresaA, recursosParaAsignar: ['prueba.registros'] }, recursosVisibles),
    );
    const sinAsignar = unidadDeTrabajo.ejecutar(enEmpresaA, () =>
      unidadDeTrabajo.ejecutar({ ...enEmpresaA, sinAsignarAlCrear: true }, recursosVisibles),
    );

    await expect(paraAsignar).rejects.toThrow(ContextoDistintoEnLaTransaccion);
    await expect(sinAsignar).rejects.toThrow(ContextoDistintoEnLaTransaccion);
  });
});

describe('consulta de solo lectura', () => {
  it('lee solo lo de la empresa del contexto', async () => {
    expect(await unidadDeTrabajo.consultar(enEmpresaA, recursosVisibles)).toEqual(['de-a']);
  });

  it('un insert da 25006 y no guarda nada', async () => {
    const escritura = unidadDeTrabajo.consultar(enEmpresaA, async () => void (await registrarAcceso(enEmpresaA, 'x')));

    await expect(escritura).rejects.toMatchObject({ cause: { code: '25006' } });
    expect(await unidadDeTrabajo.ejecutar(enEmpresaA, recursosVisibles)).toEqual(['de-a']);
  });

  it('una consulta lenta se cancela a los 2 segundos (57014)', async () => {
    const lenta = unidadDeTrabajo.consultar(
      enEmpresaA,
      async () => void (await transaccionEnCurso().execute(sql`select pg_sleep(3)`)),
    );

    await expect(lenta).rejects.toMatchObject({ cause: { code: '57014' } });
  });

  it('se rechaza dentro de una unidad de trabajo en curso', async () => {
    const anidada = unidadDeTrabajo.ejecutar(enEmpresaA, () => unidadDeTrabajo.consultar(enEmpresaA, recursosVisibles));

    await expect(anidada).rejects.toThrow(ConsultaDentroDeUnaUnidadDeTrabajo);
  });

  it('un punto de guardado aísla el fallo de un paso y la transacción sigue sana', async () => {
    const resultado = await unidadDeTrabajo.consultar(enEmpresaA, async () => {
      const fallo = await unidadDeTrabajo
        .aislar(() => transaccionEnCurso().execute(sql`select 1/0`))
        .then(
          () => false,
          () => true,
        );
      return { fallo, visibles: await recursosVisibles() };
    });

    expect(resultado).toEqual({ fallo: true, visibles: ['de-a'] });
  });
});

describe('tareas para después de confirmar', () => {
  it('corren cuando se confirma la transacción más externa, no antes', async () => {
    const orden: string[] = [];

    await unidadDeTrabajo.ejecutar(enEmpresaA, async () => {
      await unidadDeTrabajo.ejecutar({ ...enEmpresaA }, async () => {
        despuesDeConfirmar(async () => void orden.push('tarea'));
      });
      orden.push('trabajo');
    });
    orden.push('fin');

    expect(orden).toEqual(['trabajo', 'tarea', 'fin']);
  });

  it('si la transacción se deshace, se descartan', async () => {
    const orden: string[] = [];
    const conFallo = unidadDeTrabajo.ejecutar(enEmpresaA, async () => {
      despuesDeConfirmar(async () => void orden.push('tarea'));
      throw new FalloProvocado();
    });

    await expect(conFallo).rejects.toThrow(FalloProvocado);
    expect(orden).toEqual([]);
  });

  it('fuera de una unidad de trabajo avisa que no la dejó pendiente', () => {
    expect(despuesDeConfirmar(async () => {})).toBe(false);
  });
});

describe('tareas que fallan se registran (S4)', () => {
  const fallos: string[] = [];
  const registrada = new UnidadDeTrabajoPostgres(bd, (momento, descripcion, error) => {
    fallos.push(`${momento}:${descripcion}:${(error as Error).message}`);
  });

  it('las de deshacer que fallan quedan en el registro con su descripción y el error original sale', async () => {
    fallos.length = 0;
    const conFallo = registrada.ejecutar(enEmpresaA, async () => {
      siSeDeshace(async () => Promise.reject(new Error('sin permiso')), 'a/b/c.pdf');
      throw new FalloProvocado();
    });

    await expect(conFallo).rejects.toThrow(FalloProvocado);
    expect(fallos).toEqual(['al_deshacer:a/b/c.pdf:sin permiso']);
  });

  it('las de deshacer de un punto de guardado que se deshace corren ahí y, si fallan, se registran', async () => {
    fallos.length = 0;
    const conPunto = registrada.ejecutar(enEmpresaA, () =>
      registrada.aislar(async () => {
        siSeDeshace(async () => Promise.reject(new Error('sin permiso')), 'a/b/d.pdf');
        throw new FalloProvocado();
      }),
    );

    await expect(conPunto).rejects.toThrow(FalloProvocado);
    expect(fallos).toEqual(['al_deshacer:a/b/d.pdf:sin permiso']);
  });

  it('las de confirmar corren todas, las que fallan se registran y la respuesta no cambia', async () => {
    fallos.length = 0;
    const orden: string[] = [];

    const resultado = await registrada.ejecutar(enEmpresaA, async () => {
      despuesDeConfirmar(async () => Promise.reject(new Error('falló')), 'primera');
      despuesDeConfirmar(async () => void orden.push('segunda'), 'segunda');
      return 'respuesta';
    });

    expect(resultado).toBe('respuesta');
    expect(orden).toEqual(['segunda']);
    expect(fallos).toEqual(['al_confirmar:primera:falló']);
  });
});

describe('tareas para si se deshace', () => {
  it('corren cuando la transacción más externa se deshace', async () => {
    const orden: string[] = [];
    const conFallo = unidadDeTrabajo.ejecutar(enEmpresaA, async () => {
      await unidadDeTrabajo.ejecutar({ ...enEmpresaA }, async () => {
        siSeDeshace(async () => void orden.push('tarea'));
      });
      throw new FalloProvocado();
    });

    await expect(conFallo).rejects.toThrow(FalloProvocado);
    expect(orden).toEqual(['tarea']);
  });

  it('se descartan si la transacción se confirma', async () => {
    const orden: string[] = [];

    await unidadDeTrabajo.ejecutar(enEmpresaA, async () => void siSeDeshace(async () => void orden.push('tarea')));

    expect(orden).toEqual([]);
  });

  it('una tarea que falla no tapa el error original ni frena a las demás', async () => {
    const orden: string[] = [];
    const conFallo = unidadDeTrabajo.ejecutar(enEmpresaA, async () => {
      siSeDeshace(async () => Promise.reject(new Error('no se pudo borrar')));
      siSeDeshace(async () => void orden.push('segunda'));
      throw new FalloProvocado();
    });

    await expect(conFallo).rejects.toThrow(FalloProvocado);
    expect(orden).toEqual(['segunda']);
  });

  it('una compensación ya corrida por un punto de guardado no vuelve a correr si se deshace toda la transacción', async () => {
    const corridas: string[] = [];
    const todo = unidadDeTrabajo.ejecutar(enEmpresaA, async () => {
      siSeDeshace(async () => void corridas.push('afuera'));
      await unidadDeTrabajo
        .aislar(async () => {
          siSeDeshace(async () => void corridas.push('adentro'));
          throw new FalloProvocado();
        })
        .catch(() => undefined);
      throw new FalloProvocado();
    });

    await expect(todo).rejects.toThrow(FalloProvocado);
    expect(corridas).toEqual(['adentro', 'afuera']);
  });

  it('fuera de una unidad de trabajo avisa que no la dejó pendiente', () => {
    expect(siSeDeshace(async () => {})).toBe(false);
  });
});
