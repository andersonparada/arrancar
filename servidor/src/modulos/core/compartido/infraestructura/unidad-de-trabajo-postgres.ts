import { AsyncLocalStorage } from 'node:async_hooks';
import { sql } from 'drizzle-orm';
import type { BaseDatos, Transaccion } from '../../base-datos/conexion.js';
import type { ContextoEmpresa } from '../aplicacion/contexto-empresa.js';
import type { UnidadDeTrabajo } from '../aplicacion/unidad-de-trabajo.js';
import { fijarTiemposDeConsulta } from '../../base-datos/tiempos-de-espera.js';
import {
  ConsultaDentroDeUnaUnidadDeTrabajo,
  ConsultaFueraDeUnidadDeTrabajo,
  ContextoDistintoEnLaTransaccion,
  EmpresaNoEsNueva,
  EmpresaNuevaYaEnCurso,
} from './errores-de-unidad-de-trabajo.js';
import { mismoContexto } from './mismo-contexto.js';
import { fijarVariablesDeSeguridad } from './variables-de-seguridad.js';

type Tarea = () => Promise<void>;

/** Una tarea pendiente y cómo nombrarla en el registro si falla (nunca contenido, solo una ruta relativa o similar). */
interface TareaPendiente {
  ejecutar: Tarea;
  descripcion: string;
}

/** Cómo se informa que una tarea de la transacción falló; recibe el momento, la descripción y el error. */
export type RegistroDeFallos = (momento: 'al_confirmar' | 'al_deshacer', descripcion: string, error: unknown) => void;

const registroPorOmision: RegistroDeFallos = (momento, descripcion, error) => {
  const detalle = error instanceof Error ? error.message : String(error);
  process.stderr.write(
    `${JSON.stringify({ nivel: 'error', msg: 'Falló una tarea de la transacción', momento, descripcion, detalle })}\n`,
  );
};

interface TrabajoEnCurso {
  transaccion: Transaccion;
  contexto: ContextoEmpresa;
  /** Lo que espera a que la transacción más externa se confirme. */
  alConfirmar: TareaPendiente[];
  /** Lo que espera a que la transacción más externa se deshaga. */
  alDeshacer: TareaPendiente[];
  /** Estado de las empresas nuevas de esta transacción (se comparte entre los puntos de guardado). */
  nuevas: EstadoDeEmpresasNuevas;
}

/** Empresas ya abiertas como nuevas en la transacción y si hay una abierta ahora mismo. */
interface EstadoDeEmpresasNuevas {
  abiertas: Set<string>;
  enCurso: boolean;
}

const trabajoEnCurso = new AsyncLocalStorage<TrabajoEnCurso>();

export {
  ConsultaDentroDeUnaUnidadDeTrabajo,
  ConsultaFueraDeUnidadDeTrabajo,
  ContextoDistintoEnLaTransaccion,
  EmpresaNoEsNueva,
  EmpresaNuevaYaEnCurso,
};

/**
 * Transacción de PostgreSQL con las variables de seguridad del contexto. Los
 * repositorios la obtienen con `transaccionEnCurso()`, sin recibirla por parámetro.
 * Si ya hay una en curso con el mismo contexto, el trabajo se une a ella.
 */
export class UnidadDeTrabajoPostgres implements UnidadDeTrabajo {
  constructor(
    private readonly baseDatos: BaseDatos,
    private readonly registro: RegistroDeFallos = registroPorOmision,
  ) {}

  async ejecutar<Resultado>(contexto: ContextoEmpresa, trabajo: () => Promise<Resultado>): Promise<Resultado> {
    const enCurso = trabajoEnCurso.getStore();
    if (enCurso) return this.unirseAl(enCurso, contexto, trabajo);

    return this.abrirNueva(contexto, trabajo, false);
  }

  async consultar<Resultado>(contexto: ContextoEmpresa, trabajo: () => Promise<Resultado>): Promise<Resultado> {
    if (trabajoEnCurso.getStore()) throw new ConsultaDentroDeUnaUnidadDeTrabajo();
    return this.abrirNueva(contexto, trabajo, true);
  }

  private async abrirNueva<Resultado>(
    contexto: ContextoEmpresa,
    trabajo: () => Promise<Resultado>,
    soloLectura: boolean,
  ): Promise<Resultado> {
    const trabajoNuevo = {
      contexto,
      alConfirmar: [] as TareaPendiente[],
      alDeshacer: [] as TareaPendiente[],
      nuevas: { abiertas: new Set<string>(), enCurso: false },
    };
    const resultado = await this.ejecutarEnTransaccion(trabajoNuevo, trabajo, soloLectura);
    await this.correr(trabajoNuevo.alConfirmar, 'al_confirmar');
    return resultado;
  }

  async aislar<Resultado>(trabajo: () => Promise<Resultado>): Promise<Resultado> {
    const enCurso = trabajoEnCurso.getStore();
    if (!enCurso) return trabajo();
    return this.enPuntoDeGuardado(enCurso, (punto) => trabajoEnCurso.run({ ...enCurso, transaccion: punto }, trabajo));
  }

  async ejecutarEnEmpresaNueva<Resultado>(empresaId: string, trabajo: () => Promise<Resultado>): Promise<Resultado> {
    const enCurso = trabajoEnCurso.getStore();
    if (!enCurso) throw new ConsultaFueraDeUnidadDeTrabajo();
    const { nuevas } = enCurso;
    if (nuevas.enCurso) throw new EmpresaNuevaYaEnCurso();
    if (nuevas.abiertas.has(empresaId)) throw new EmpresaNoEsNueva();
    nuevas.enCurso = true;
    nuevas.abiertas.add(empresaId);
    const contexto: ContextoEmpresa = { ...enCurso.contexto, empresaId };
    try {
      return await this.enPuntoDeGuardado(enCurso, async (punto) => {
        await this.exigirQueSeCreoAqui(punto, contexto);
        await fijarVariablesDeSeguridad(punto, contexto);
        const resultado = await trabajoEnCurso.run({ ...enCurso, transaccion: punto, contexto }, trabajo);
        await fijarVariablesDeSeguridad(punto, enCurso.contexto);
        return resultado;
      });
    } finally {
      nuevas.enCurso = false;
    }
  }

  /**
   * Abre un punto de guardado. Si se deshace: las tareas de `despuesDeConfirmar` registradas dentro se descartan
   * (lo que las pidió ya no existe) y las de `siSeDeshace` se sacan de la lista y **se ejecutan** ahí mismo,
   * después del rollback del punto, porque compensan efectos fuera de la base (un archivo ya escrito) que el
   * rollback no deshace. Así no vuelven a correr si después se deshace toda la transacción.
   */
  private async enPuntoDeGuardado<Resultado>(
    enCurso: TrabajoEnCurso,
    abrir: (punto: Transaccion) => Promise<Resultado>,
  ): Promise<Resultado> {
    const alConfirmar = enCurso.alConfirmar.length;
    const alDeshacer = enCurso.alDeshacer.length;
    try {
      return await enCurso.transaccion.transaction(abrir);
    } catch (error) {
      enCurso.alConfirmar.length = Math.min(enCurso.alConfirmar.length, alConfirmar);
      const compensaciones = enCurso.alDeshacer.splice(alDeshacer);
      await this.correr(compensaciones, 'al_deshacer');
      throw error;
    }
  }

  /**
   * Comprobación previa, **antes** de cambiar las variables de seguridad: quien llama ya insertó la empresa en
   * `core.empresas` (con la transacción de afuera) y debe existir con ese id, en la cuenta del contexto y con
   * `creado_en = now()` (lo pone la base con su valor por omisión; `now()` es el inicio de la transacción, así
   * que una empresa anterior no pasa). Nunca se trabaja en una empresa que no se probó como nueva.
   * La seguridad descansa en esta comprobación y en dos defensas de la base: `core.empresas` tiene RLS de escritura
   * por cuenta (nadie inserta una empresa en otra cuenta) y un disparador más el privilegio por columna impiden
   * cambiar `cuenta_id` y `creado_en`, así que una empresa vieja no puede pasar por nueva. Su lectura también es por
   * cuenta: una empresa de otra cuenta no se ve, así que tampoco es nueva.
   */
  private async exigirQueSeCreoAqui(punto: Transaccion, contexto: ContextoEmpresa): Promise<void> {
    const filas = await punto.execute(
      sql`select 1 from core.empresas where id = ${contexto.empresaId} and cuenta_id = ${contexto.cuentaId} and creado_en = now()`,
    );
    if (filas.rows.length === 0) throw new EmpresaNoEsNueva();
  }

  private async ejecutarEnTransaccion<Resultado>(
    nuevo: Omit<TrabajoEnCurso, 'transaccion'>,
    trabajo: () => Promise<Resultado>,
    soloLectura: boolean,
  ): Promise<Resultado> {
    try {
      return await this.baseDatos.transaction(
        async (transaccion) => {
          await fijarVariablesDeSeguridad(
            transaccion,
            nuevo.contexto,
            soloLectura ? fijarTiemposDeConsulta : undefined,
          );
          return trabajoEnCurso.run({ ...nuevo, transaccion }, trabajo);
        },
        soloLectura ? { accessMode: 'read only' } : undefined,
      );
    } catch (error) {
      await this.correr(nuevo.alDeshacer, 'al_deshacer');
      throw error;
    }
  }

  /** Corre todas las tareas; las que fallan se registran y no cambian la respuesta (la transacción ya terminó). */
  private async correr(tareas: TareaPendiente[], momento: 'al_confirmar' | 'al_deshacer'): Promise<void> {
    for (const { ejecutar, descripcion } of tareas) {
      await ejecutar().catch((error: unknown) => this.registro(momento, descripcion, error));
    }
  }

  private unirseAl<Resultado>(
    enCurso: TrabajoEnCurso,
    contexto: ContextoEmpresa,
    trabajo: () => Promise<Resultado>,
  ): Promise<Resultado> {
    if (!mismoContexto(enCurso.contexto, contexto)) throw new ContextoDistintoEnLaTransaccion();
    return trabajo();
  }
}

/** La transacción de la unidad de trabajo actual; falla si no hay ninguna, para no consultar sin seguridad. */
export function transaccionEnCurso(): Transaccion {
  const enCurso = trabajoEnCurso.getStore();
  if (!enCurso) throw new ConsultaFueraDeUnidadDeTrabajo();
  return enCurso.transaccion;
}

/** El contexto (empresa, cuenta y usuario) de la unidad de trabajo actual; falla si no hay ninguna. */
export function contextoEnCurso(): ContextoEmpresa {
  const enCurso = trabajoEnCurso.getStore();
  if (!enCurso) throw new ConsultaFueraDeUnidadDeTrabajo();
  return enCurso.contexto;
}

/**
 * Deja una tarea para después de que se confirme la transacción más externa (si esa se deshace, la tarea se descarta). Una tarea que falla se registra y no cambia la respuesta.
 * Devuelve `false` si no hay ninguna unidad de trabajo en curso: quien llama debe hacer la tarea de inmediato.
 */
export function despuesDeConfirmar(tarea: Tarea, descripcion = 'tarea'): boolean {
  const enCurso = trabajoEnCurso.getStore();
  if (!enCurso) return false;
  enCurso.alConfirmar.push({ ejecutar: tarea, descripcion });
  return true;
}

/**
 * Deja una tarea para si se deshace la transacción más externa (si se confirma, se descarta). Si lo que se deshace
 * es un punto de guardado (`aislar`, `ejecutarEnEmpresaNueva`) que la contiene, corre en ese momento (después del
 * rollback del punto) y no vuelve a correr. Sin unidad de trabajo
 * en curso devuelve `false` y no hace nada: no hay nada que deshacer. Una tarea que falla se registra y no tapa el error original.
 */
export function siSeDeshace(tarea: Tarea, descripcion = 'tarea'): boolean {
  const enCurso = trabajoEnCurso.getStore();
  if (!enCurso) return false;
  enCurso.alDeshacer.push({ ejecutar: tarea, descripcion });
  return true;
}

/** Si hay una unidad de trabajo en curso (para exigir que ciertas operaciones largas corran fuera de ella). */
export function hayUnidadDeTrabajoEnCurso(): boolean {
  return trabajoEnCurso.getStore() !== undefined;
}

/**
 * Corre `trabajo` sobre una transacción ya abierta que **no** es de una empresa sino de una cuenta (la de activar o
 * desactivar módulos, con `app.cuenta_id` fijado): así lo que consulta con `ejecutorActual` usa esa misma transacción en
 * vez de tomar otra conexión. No admite abrir una unidad de trabajo dentro (su contexto no tiene empresa ni usuario).
 */
export function conTransaccionDeCuenta<Resultado>(
  datos: { transaccion: Transaccion; cuentaId: string },
  trabajo: () => Promise<Resultado>,
): Promise<Resultado> {
  const contexto: ContextoEmpresa = { empresaId: '', cuentaId: datos.cuentaId, usuarioId: '' };
  const nuevas = { abiertas: new Set<string>(), enCurso: false };
  return trabajoEnCurso.run(
    { transaccion: datos.transaccion, contexto, alConfirmar: [], alDeshacer: [], nuevas },
    trabajo,
  );
}
