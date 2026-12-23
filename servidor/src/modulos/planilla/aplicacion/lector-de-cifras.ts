import type {
  CircunscripcionDeDepartamento,
  EscalonDeSuspension,
  ParametroLegal,
  SalarioMinimo,
} from '../dominio/cifras.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import type { ClaveDeParametro } from '../dominio/parametros-legales.js';
import type { ActividadDeSalarioMinimo, Circunscripcion } from '../dominio/salario-minimo.js';
import { conjuntoVigenteA, vigenteA } from '../dominio/vigencia.js';
import type { RepositorioDeVigencias } from './puertos/repositorio-de-vigencias.js';

export interface RepositoriosDeCifras {
  parametros: RepositorioDeVigencias<ParametroLegal>;
  salarios: RepositorioDeVigencias<SalarioMinimo>;
  circunscripciones: RepositorioDeVigencias<CircunscripcionDeDepartamento>;
  escala: RepositorioDeVigencias<EscalonDeSuspension>;
}

/**
 * Lo que el cálculo de la planilla necesita de la ley, **por fecha y versión**: nada va escrito en el código. Cada
 * lectura toma la vigencia más reciente que no pase de la fecha y, dentro de ella, la versión mayor. Si no hay ninguna,
 * falla con `ParametroSinVigencia` en vez de inventar una cifra.
 */
export class LectorDeCifras {
  constructor(private readonly repositorios: RepositoriosDeCifras) {}

  /** @throws ParametroSinVigencia */
  async parametro(clave: ClaveDeParametro, fecha: string): Promise<ParametroLegal> {
    const historial = await this.repositorios.parametros.listar();
    const fila = vigenteA(
      historial.filter((parametro) => parametro.clave === clave),
      fecha,
    );
    return fila ?? this.faltaLa(clave, fecha);
  }

  /** @throws ParametroSinVigencia */
  async salarioMinimo(
    actividad: ActividadDeSalarioMinimo,
    circunscripcion: Circunscripcion,
    fecha: string,
  ): Promise<SalarioMinimo> {
    const historial = await this.repositorios.salarios.listar();
    const fila = vigenteA(
      historial.filter((salario) => salario.actividad === actividad && salario.circunscripcion === circunscripcion),
      fecha,
    );
    return fila ?? this.faltaLa(`salario mínimo ${actividad} circunscripción ${circunscripcion}`, fecha);
  }

  /** Los días, después de la fecha, desde los que rige algún salario mínimo ya cargado, en orden. */
  async cambiosDeSalarioMinimo(fecha: string): Promise<string[]> {
    const historial = await this.repositorios.salarios.listar();
    const posteriores = historial.map((salario) => salario.vigenteDesde).filter((desde) => desde > fecha);
    return [...new Set(posteriores)].sort();
  }

  /** La circunscripción de un departamento, o `null` si nadie la cargó (la revisión del mínimo no se hace, no se adivina). */
  async circunscripcionDe(departamentoCodigo: string, fecha: string): Promise<CircunscripcionDeDepartamento | null> {
    const historial = await this.repositorios.circunscripciones.listar();
    return vigenteA(
      historial.filter((fila) => fila.departamentoCodigo === departamentoCodigo),
      fecha,
    );
  }

  /** Los escalones de CT art. 67 que rigen en la fecha: la escala de la vigencia más reciente, completa. */
  async escalaDeSuspension(fecha: string): Promise<EscalonDeSuspension[]> {
    const historial = await this.repositorios.escala.listar();
    return conjuntoVigenteA(historial, fecha, (escalon) => String(escalon.antiguedadMinimaMeses));
  }

  private faltaLa(cifra: string, fecha: string): never {
    throw new ParametroSinVigencia(cifra, fecha);
  }
}
