import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { FuncionesSinConfigurar, FuncionNoDisponible } from '../dominio/errores-de-funciones.js';
import type { NombreDeFuncion } from '../dominio/funciones-de-empresa.js';
import type { CandadoDeFunciones, FuncionesDeLaEmpresa } from './puertos/puertos-de-funciones.js';

/** Lo que un caso de uso declara sobre las funciones de la empresa (§24.10-S2): necesita una, o está exento con su razón. */
export type RequisitoDeFuncion = (
  | { tipo: 'funcion'; funcion: NombreDeFuncion }
  | { tipo: 'segun-operacion'; razon: string }
  | { tipo: 'exento'; razon: string }
) & { bajaElDinero?: true };

/** Puede bajar el dinero guardado (CXC-DG-A): además toma su candado, después del de funciones y antes de leer filas. */
export const bajandoElDinero = (requisito: RequisitoDeFuncion): RequisitoDeFuncion => ({
  ...requisito,
  bajaElDinero: true,
});

/**
 * El caso de uso escribe en caja, crédito o cartera pero decide qué función le toca según lo que pide: toma el candado
 * compartido antes de leer las funciones, y la lectura (posterior al candado) la hace él mismo.
 */
export const segunLaOperacion = (razon: string): RequisitoDeFuncion => {
  if (razon.trim() === '') throw new Error('Un requisito según la operación necesita su razón.');
  return { tipo: 'segun-operacion', razon };
};

/** El caso de uso solo corre si la empresa tiene encendida esta función. */
export const requiere = (funcion: NombreDeFuncion): RequisitoDeFuncion => ({ tipo: 'funcion', funcion });

/** El caso de uso no depende de ninguna función (solo lee, o él mismo toma el candado); la razón queda escrita. */
export const exento = (razon: string): RequisitoDeFuncion => {
  if (razon.trim() === '') throw new Error('Una exención de función necesita su razón.');
  return { tipo: 'exento', razon };
};

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  funciones: FuncionesDeLaEmpresa;
  candado: CandadoDeFunciones;
}

/**
 * Abre la unidad de trabajo de un caso de uso de Ventas y cobros y, **antes que cualquier otra cosa**, comprueba la
 * función que el caso de uso declaró: toma el candado compartido y **después** lee la fila con la transacción en curso.
 * Así `CambiarFunciones`, que toma el exclusivo, queda ordenado con todo lo que usa la función: nada entra a crédito
 * mientras se apaga la cartera. Si la fila falta, falla cerrado (`funciones_sin_configurar`).
 *
 * El aislamiento de la transacción es `READ COMMITTED`: la lectura de la fila ve lo confirmado después de tomar el
 * candado. **No lo suba** (`REPEATABLE READ` o más) sin revisar esto: la fila se leería con la foto de antes del candado.
 * Si el caso de uso se une a una transacción que ya estaba abierta (un manejador del mediador o un suscriptor), el
 * candado no es lo primero de esa transacción, pero sí lo primero que hace el guardia, y la lectura sigue siendo posterior.
 */
export class GuardiaDeFunciones {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar<Resultado>(
    contexto: ContextoEmpresa,
    requisito: RequisitoDeFuncion,
    trabajo: () => Promise<Resultado>,
  ): Promise<Resultado> {
    return this.dependencias.unidadDeTrabajo.ejecutar(contexto, async () => {
      if (requisito.tipo === 'funcion') await this.exigir(requisito.funcion);
      if (requisito.tipo === 'segun-operacion') await this.dependencias.candado.tomarCompartido();
      if (requisito.bajaElDinero) await this.dependencias.candado.tomarDelDineroGuardado();
      return trabajo();
    });
  }

  /** Para una consulta exenta: de solo lectura y con los tiempos máximos cortos (`UnidadDeTrabajo.consultar`). */
  consultar<Resultado>(contexto: ContextoEmpresa, trabajo: () => Promise<Resultado>): Promise<Resultado> {
    return this.dependencias.unidadDeTrabajo.consultar(contexto, trabajo);
  }

  /** Para quien decide según la operación: exige la función con la transacción en curso. */
  async exigir(funcion: NombreDeFuncion): Promise<void> {
    await this.dependencias.candado.tomarCompartido();
    const funciones = await this.dependencias.funciones.leer();
    if (!funciones) throw new FuncionesSinConfigurar();
    if (!funciones[funcion]) throw new FuncionNoDisponible(funcion);
  }
}

/**
 * Base de todo caso de uso de Ventas y cobros (de escritura o de lectura), de cada manejador del mediador, suscriptor
 * de eventos, importación y trabajo programado: **declara su requisito** y la unidad de trabajo lo ejecuta primero.
 * Una prueba revisa que ninguna clase de `aplicacion/casos-uso`, `manejadores`, `suscriptores`, `importaciones` y
 * `trabajos` quede sin declararlo (`declaracion-de-funciones.prueba.ts`).
 *
 * `antesDeAbrir` es para lo que debe resolverse **fuera** de la transacción (verificar una contraseña, que es lenta);
 * lo que devuelve llega a `correr`. Si la transacción debe abrirse con otro operador que el que pidió (por ejemplo, uno
 * que ve el traslado de otra caja), `contextoDe` lo devuelve a partir de ese resultado.
 */
export abstract class CasoDeUsoConFuncion<Entrada, Salida, Previo = void> {
  abstract readonly requisito: RequisitoDeFuncion;

  constructor(private readonly guardia: GuardiaDeFunciones) {}

  async ejecutar(operador: Operador, entrada: Entrada): Promise<Salida> {
    const previo = await this.antesDeAbrir(operador, entrada);
    const contexto = this.contextoDe(operador, previo);
    return this.abrir(contexto, () => this.correr(operador, entrada, previo));
  }

  /** Cómo se abre la transacción del caso de uso. */
  protected abrir(contexto: Operador, trabajo: () => Promise<Salida>): Promise<Salida> {
    return this.guardia.ejecutar(contexto, this.requisito, trabajo);
  }

  protected contextoDe(operador: Operador, _previo: Previo): Operador {
    return operador;
  }

  protected antesDeAbrir(_operador: Operador, _entrada: Entrada): Promise<Previo> {
    return Promise.resolve(undefined as Previo);
  }

  protected abstract correr(operador: Operador, entrada: Entrada, previo: Previo): Promise<Salida>;
}
