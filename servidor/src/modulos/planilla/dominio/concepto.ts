import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDeConcepto } from './datos-de-concepto.js';
import { AfectacionDeSistema, ConceptoDeSistema, ConceptoInvalido } from './errores-de-concepto.js';
import { NATURALEZAS, type Afectaciones } from './naturalezas.js';
import { analizarFormula } from './formula/analizador.js';
import type { NodoDeFormula } from './formula/arbol.js';
import { usaAfiliacionLaFormula } from './formula/usos-de-formula.js';
import { validarDatosDeConcepto } from './reglas-de-concepto.js';

export type ConceptoId = Identificador<'Concepto'>;

export interface PropiedadesDeConcepto extends DatosDeConcepto {
  id: ConceptoId;
  empresaId: Identificador<'Empresa'>;
  /** Los sembrados por la ley llevan su clave; los de la empresa, `null`. */
  claveDeSistema: string | null;
  /** El árbol de su fórmula (con forma `formula`); `formulaTexto` es lo que se muestra. */
  formula: NodoDeFormula | null;
  /** La fórmula usa `afiliado_igss`: la lista lo marca porque puede pagar distinto a los no afiliados (S8). */
  usaAfiliacion: boolean;
  afectaciones: Afectaciones;
  afectacionesAjustadas: boolean;
  motivoDeAjuste: string | null;
}

const afectacionesDe = (datos: DatosDeConcepto): Afectaciones => ({ ...NATURALEZAS[datos.naturaleza].afectaciones });

const mismasAfectaciones = (a: Afectaciones, b: Afectaciones): boolean =>
  (Object.keys(a) as Array<keyof Afectaciones>).every((clave) => a[clave] === b[clave]);

/** Lo que sale de analizar la fórmula escrita. */
function derivadosDeFormula(datos: DatosDeConcepto) {
  const formula = datos.formulaTexto === null ? null : analizarFormula(datos.formulaTexto);
  return { formula, usaAfiliacion: formula !== null && usaAfiliacionLaFormula(formula) };
}

/** Lo que un concepto de sistema no cambia: lo que lo hace ser lo que es. */
const protegidosDe = (d: DatosDeConcepto) =>
  JSON.stringify([
    d.tipo,
    d.naturaleza,
    d.formaDeCalculo,
    d.referenciaDeProductividad,
    d.valor,
    d.proporcional,
    d.baseDePorcentaje,
    [...d.conceptosBaseIds].sort(),
    d.unidad,
    d.formulaTexto,
  ]);

/**
 * Un concepto del catálogo de la empresa: una clase de pago, descuento, aporte o provisión. De su naturaleza salen
 * sus afectaciones (se copian a sus columnas); ajustarlas a mano pide permiso aparte, motivo y queda auditado.
 */
export class Concepto extends Entidad<ConceptoId> {
  private constructor(private propiedades: PropiedadesDeConcepto) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeConcepto): Concepto {
    const validos = validarDatosDeConcepto(datos, false);
    return new Concepto({
      ...validos,
      ...derivadosDeFormula(validos),
      id: Identificador.nuevo(),
      empresaId,
      claveDeSistema: null,
      afectaciones: afectacionesDe(validos),
      afectacionesAjustadas: false,
      motivoDeAjuste: null,
    });
  }

  /** El concepto que siembra la ley (sin base, fórmula ni ajustes): sus datos los escribe el catálogo del dominio. */
  static crearDeSistema(empresaId: Identificador<'Empresa'>, clave: string, datos: DatosDeConcepto): Concepto {
    const validos = validarDatosDeConcepto(datos, true);
    return new Concepto({
      ...validos,
      ...derivadosDeFormula(validos),
      id: Identificador.nuevo(),
      empresaId,
      claveDeSistema: clave,
      afectaciones: afectacionesDe(validos),
      afectacionesAjustadas: false,
      motivoDeAjuste: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeConcepto): Concepto {
    return new Concepto(propiedades);
  }

  get esDeSistema(): boolean {
    return this.propiedades.claveDeSistema !== null;
  }

  /**
   * Cambia lo escrito. Un concepto de sistema solo cambia su código, nombre, nombre en el recibo, orden, si se
   * imprime y si está activo; cambiar la naturaleza de uno propio vuelve a copiar sus afectaciones (y borra el ajuste).
   * @throws ConceptoDeSistema si se intenta cambiar lo protegido de uno de sistema.
   * @throws FormulaInvalida si la fórmula no se puede analizar.
   */
  cambiarDatos(datos: DatosDeConcepto): void {
    const validos = validarDatosDeConcepto(datos, this.esDeSistema);
    if (this.esDeSistema) {
      if (protegidosDe(validos) !== protegidosDe(this.propiedades)) {
        throw new ConceptoDeSistema(
          'Un concepto de sistema no cambia su tipo, naturaleza, forma de cálculo ni valores.',
        );
      }
      this.propiedades = { ...this.propiedades, ...validos, ...derivadosDeFormula(validos) };
      return;
    }
    const cambiaNaturaleza = validos.naturaleza !== this.propiedades.naturaleza;
    this.propiedades = {
      ...this.propiedades,
      ...validos,
      ...derivadosDeFormula(validos),
      ...(cambiaNaturaleza
        ? { afectaciones: afectacionesDe(validos), afectacionesAjustadas: false, motivoDeAjuste: null }
        : {}),
    };
  }

  /**
   * Ajusta a mano lo que afecta el concepto, con su motivo. Si queda igual que lo que dice su naturaleza, el ajuste
   * se borra (el concepto vuelve a «según la ley»).
   * @throws AfectacionDeSistema si es de sistema.
   * @throws ConceptoInvalido si el motivo no lleva de 10 a 300 caracteres.
   */
  ajustarAfectaciones(afectaciones: Afectaciones, motivo: string): void {
    if (this.esDeSistema) throw new AfectacionDeSistema();
    const limpio = motivo.trim();
    if (limpio.length < 10 || limpio.length > 300) {
      throw new ConceptoInvalido('Escriba el motivo del ajuste (10 a 300 caracteres).');
    }
    const segunLaLey = mismasAfectaciones(afectaciones, afectacionesDe(this.propiedades));
    this.propiedades = {
      ...this.propiedades,
      afectaciones: { ...afectaciones },
      afectacionesAjustadas: !segunLaLey,
      motivoDeAjuste: segunLaLey ? null : limpio,
    };
  }

  /**
   * @throws ConceptoDeSistema si es de sistema: los sembrados por la ley no se eliminan.
   */
  exigirEliminable(): void {
    if (this.esDeSistema) throw new ConceptoDeSistema('Un concepto de sistema no se elimina: inactívelo si no lo usa.');
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeConcepto> {
    return { ...this.propiedades };
  }
}
