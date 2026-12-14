import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { esFechaIso } from './fecha-iso.js';

export type FiestaLocalId = Identificador<'FiestaLocal'>;

export type RepeticionDeFiesta = 'anual' | 'unica';

/** Lo que el usuario puede escribir de una fiesta local. */
export interface DatosDeFiestaLocal {
  localidadId: string;
  nombre: string;
  repeticion: RepeticionDeFiesta;
  mes: number | null;
  dia: number | null;
  fecha: string | null;
  medioDia: boolean;
  activo: boolean;
}

export interface PropiedadesDeFiestaLocal extends DatosDeFiestaLocal {
  id: FiestaLocalId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato de la fiesta local no cumple sus reglas. */
export class FiestaLocalInvalido extends DatoInvalido {
  readonly codigo = 'fiesta_local_invalido';
}

/** Un año que no es bisiesto: una fiesta que se repite cada año no cae en un 29 de febrero. */
const ANIO_COMUN = 2023;

function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new FiestaLocalInvalido(`Escriba "${campo}".`);
  if (limpio.length > 80) throw new FiestaLocalInvalido(`"${campo}" admite hasta 80 caracteres.`);
  return limpio;
}

function exigirDiaDelAnio({ mes, dia, fecha }: DatosDeFiestaLocal): void {
  if (mes === null || dia === null) throw new FiestaLocalInvalido('Una fiesta anual lleva su mes y su día.');
  if (fecha !== null) throw new FiestaLocalInvalido('Una fiesta anual no lleva fecha: lleva mes y día.');
  const mesTexto = String(mes).padStart(2, '0');
  const diaTexto = String(dia).padStart(2, '0');
  if (!esFechaIso(`${ANIO_COMUN}-${mesTexto}-${diaTexto}`)) {
    throw new FiestaLocalInvalido(`El ${dia}/${mes} no es un día del año que se repita cada año.`);
  }
}

function exigirFechaUnica({ mes, dia, fecha }: DatosDeFiestaLocal): void {
  if (fecha === null || !esFechaIso(fecha))
    throw new FiestaLocalInvalido('Una fiesta de una sola fecha lleva su fecha.');
  if (mes !== null || dia !== null) throw new FiestaLocalInvalido('Una fiesta de una sola fecha no lleva mes ni día.');
}

/** El nombre limpio y la fecha coherente con la repetición. */
function datosValidos(datos: DatosDeFiestaLocal): DatosDeFiestaLocal {
  if (datos.repeticion === 'anual') exigirDiaDelAnio(datos);
  else exigirFechaUnica(datos);
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
}

/**
 * La fiesta de una localidad (Código de Trabajo, art. 127), pagada como asueto. Se repite cada año (mes y día) o cae en
 * una fecha concreta (fiesta movible); en un año con fecha concreta, esa reemplaza a la anual.
 */
export class FiestaLocal extends Entidad<FiestaLocalId> {
  private constructor(private propiedades: PropiedadesDeFiestaLocal) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeFiestaLocal): FiestaLocal {
    return new FiestaLocal({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeFiestaLocal): FiestaLocal {
    return new FiestaLocal(propiedades);
  }

  cambiarDatos(datos: DatosDeFiestaLocal): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeFiestaLocal> {
    return { ...this.propiedades };
  }
}
