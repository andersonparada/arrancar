import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type ConceptoDeCajaId = Identificador<'ConceptoDeCaja'>;

/** Lo que el usuario puede escribir de un concepto de caja. */
export interface DatosDeConceptoDeCaja {
  nombre: string;
  tipo: 'ingreso' | 'gasto';
  activo: boolean;
}

export interface PropiedadesDeConceptoDeCaja extends DatosDeConceptoDeCaja {
  id: ConceptoDeCajaId;
  empresaId: Identificador<'Empresa'>;
}

/** Lo que se le siembra a toda empresa la primera vez (§9.2): sin rubro; «Otros» es de gasto y «Otros ingresos» de ingreso. */
export const CONCEPTOS_DE_CAJA_INICIALES: readonly DatosDeConceptoDeCaja[] = [
  { nombre: 'Compras menores', tipo: 'gasto', activo: true },
  { nombre: 'Servicios', tipo: 'gasto', activo: true },
  { nombre: 'Otros', tipo: 'gasto', activo: true },
  { nombre: 'Otros ingresos', tipo: 'ingreso', activo: true },
];

/** Un dato del concepto de caja no cumple sus reglas. */
export class ConceptoDeCajaInvalido extends DatoInvalido {
  readonly codigo = 'concepto_de_caja_invalido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new ConceptoDeCajaInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** Los textos obligatorios no pueden quedar vacíos. */
function datosValidos(datos: DatosDeConceptoDeCaja): DatosDeConceptoDeCaja {
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
}

/** Concepto de caja de la empresa. Sus reglas van aquí, en el dominio. */
export class ConceptoDeCaja extends Entidad<ConceptoDeCajaId> {
  private constructor(private propiedades: PropiedadesDeConceptoDeCaja) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeConceptoDeCaja): ConceptoDeCaja {
    return new ConceptoDeCaja({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeConceptoDeCaja): ConceptoDeCaja {
    return new ConceptoDeCaja(propiedades);
  }

  cambiarDatos(datos: DatosDeConceptoDeCaja): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeConceptoDeCaja> {
    return { ...this.propiedades };
  }
}
