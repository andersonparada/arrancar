import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type CultivoId = Identificador<'Cultivo'>;

/** Lo que el usuario puede escribir de un cultivo. */
export interface DatosDeCultivo {
  nombre: string;
  clase: 'anual' | 'permanente' | 'semipermanente';
  nombreCientifico: string | null;
  tratamientoDeSiembra: 'plantacion' | 'ciclo_productivo' | null;
  diasDeCiclo: number | null;
  mesesDeFormacion: number | null;
  diasAPrimeraCosecha: number | null;
  vidaProductivaMeses: number | null;
  unidadDeRendimiento: string | null;
  rendimientoEsperado: string | null;
  activo: boolean;
}

export interface PropiedadesDeCultivo extends DatosDeCultivo {
  id: CultivoId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato del cultivo no cumple sus reglas. */
export class CultivoInvalido extends DatoInvalido {
  readonly codigo = 'cultivo_invalido';
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new CultivoInvalido(`Escriba "${campo}".`);
  return limpio;
}

const RANGOS: ReadonlyArray<readonly [keyof DatosDeCultivo, string, number]> = [
  ['diasDeCiclo', 'Días de ciclo', 3650],
  ['mesesDeFormacion', 'Meses de formación', 240],
  ['diasAPrimeraCosecha', 'Días a la primera cosecha', 3650],
  ['vidaProductivaMeses', 'Vida productiva', 1200],
];

/** Los tiempos propios de una planta que dura (formación, primera cosecha, vida) no se dan en un cultivo anual. */
const SOLO_DE_PLANTAS_QUE_DURAN: ReadonlyArray<readonly [keyof DatosDeCultivo, string]> = [
  ['mesesDeFormacion', 'Los meses de formación'],
  ['diasAPrimeraCosecha', 'Los días a la primera cosecha'],
  ['vidaProductivaMeses', 'La vida productiva'],
];

function exigirRangos(datos: DatosDeCultivo): void {
  for (const [campo, nombre, maximo] of RANGOS) {
    const valor = datos[campo] as number | null;
    if (valor === null) continue;
    if (!Number.isInteger(valor) || valor < 1 || valor > maximo)
      throw new CultivoInvalido(`"${nombre}" va entre 1 y ${maximo}.`);
  }
}

function exigirTiemposDeLaClase(datos: DatosDeCultivo): void {
  if (datos.clase !== 'anual') return;
  for (const [campo, nombre] of SOLO_DE_PLANTAS_QUE_DURAN) {
    if (datos[campo] !== null)
      throw new CultivoInvalido(`${nombre} solo se dan en cultivos permanentes o semipermanentes.`);
  }
}

/** El tratamiento solo existe en las plantas que duran; si no se elige, es `plantacion` (§22.2). */
function tratamientoDe(datos: DatosDeCultivo): DatosDeCultivo['tratamientoDeSiembra'] {
  if (datos.clase !== 'anual') return datos.tratamientoDeSiembra ?? 'plantacion';
  if (datos.tratamientoDeSiembra !== null)
    throw new CultivoInvalido('El tratamiento de la siembra solo se elige en cultivos permanentes o semipermanentes.');
  return null;
}

function exigirRendimiento(datos: DatosDeCultivo): void {
  if (datos.rendimientoEsperado === null) return;
  if (!/^\d+(\.\d+)?$/.test(datos.rendimientoEsperado) || Number(datos.rendimientoEsperado) <= 0)
    throw new CultivoInvalido('El rendimiento esperado debe ser mayor que cero.');
}

/** Textos recortados y reglas de la clase: tiempos en rango y tratamiento solo en plantas que duran. */
function datosValidos(datos: DatosDeCultivo): DatosDeCultivo {
  exigirRangos(datos);
  exigirTiemposDeLaClase(datos);
  exigirRendimiento(datos);
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre'), tratamientoDeSiembra: tratamientoDe(datos) };
}

/** Cultivo de la empresa. Sus reglas van aquí, en el dominio. */
export class Cultivo extends Entidad<CultivoId> {
  private constructor(private propiedades: PropiedadesDeCultivo) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeCultivo): Cultivo {
    return new Cultivo({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeCultivo): Cultivo {
    return new Cultivo(propiedades);
  }

  cambiarDatos(datos: DatosDeCultivo): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeCultivo> {
    return { ...this.propiedades };
  }
}
