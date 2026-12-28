import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  InstalacionConHistoria,
  InstalacionConLotesAbiertos,
  InstalacionDeOtraFinca,
  InstalacionInactiva,
  InstalacionInvalida,
} from './errores-de-instalaciones.js';
import { MAXIMO_DE_CABEZAS } from './movimiento-de-lote.js';

export const TIPOS_DE_INSTALACION = [
  'corral',
  'galpon',
  'porqueriza',
  'maternidad',
  'precebo',
  'aprisco',
  'caballeriza',
  'establo',
  'otro',
] as const;

export type TipoDeInstalacion = (typeof TIPOS_DE_INSTALACION)[number];
export type InstalacionId = Identificador<'Instalacion'>;

/** Lo que el usuario puede escribir de una instalación. */
export interface DatosDeInstalacion {
  localidadId: string;
  nombre: string;
  tipo: TipoDeInstalacion;
  /** Cuántas cabezas caben; sin dato no se avisa. */
  capacidad: number | null;
  activo: boolean;
}

export interface PropiedadesDeInstalacion extends DatosDeInstalacion {
  id: InstalacionId;
  empresaId: Identificador<'Empresa'>;
}

/** Cuántos lotes están en la instalación y cuántos de ellos siguen abiertos. */
export interface UsoDeInstalacion {
  lotes: number;
  abiertos: number;
}

const LARGO_DEL_NOMBRE = 80;
/** El mismo tope que un movimiento de cabezas: más es un dedazo y no cabría en la columna. */
export const CAPACIDAD_MAXIMA = MAXIMO_DE_CABEZAS;
export const MENSAJE_DE_CAPACIDAD_MAXIMA = `La capacidad máxima es de ${CAPACIDAD_MAXIMA.toLocaleString('en-US')} cabezas.`;

/** El nombre recortado; la capacidad, si se da, mayor que cero. */
function datosValidos(datos: DatosDeInstalacion): DatosDeInstalacion {
  const nombre = datos.nombre.trim();
  if (!nombre || nombre.length > LARGO_DEL_NOMBRE)
    throw new InstalacionInvalida(`El nombre lleva de 1 a ${LARGO_DEL_NOMBRE} caracteres.`);
  if (datos.capacidad !== null && datos.capacidad < 1)
    throw new InstalacionInvalida('La capacidad debe ser mayor que cero.');
  if (datos.capacidad !== null && datos.capacidad > CAPACIDAD_MAXIMA)
    throw new InstalacionInvalida(MENSAJE_DE_CAPACIDAD_MAXIMA);
  return { ...datos, nombre };
}

/** Galpón, corral u otro lugar de una finca donde puede estar un lote. Sus reglas van aquí, en el dominio. */
export class Instalacion extends Entidad<InstalacionId> {
  private constructor(private propiedades: PropiedadesDeInstalacion) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeInstalacion): Instalacion {
    return new Instalacion({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeInstalacion): Instalacion {
    return new Instalacion(propiedades);
  }

  /**
   * @throws InstalacionConLotesAbiertos o InstalacionConHistoria si cambia de finca y tiene lotes.
   * @throws InstalacionInvalida si un dato no cumple.
   */
  cambiarDatos(datos: DatosDeInstalacion, uso: UsoDeInstalacion): void {
    if (datos.localidadId !== this.propiedades.localidadId) this.exigirSinLotes(uso, 'cambia de finca');
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** @throws InstalacionConLotesAbiertos o InstalacionConHistoria si algún lote está o estuvo en ella. */
  exigirSinLotes({ lotes, abiertos }: UsoDeInstalacion, accion: 'cambia de finca' | 'se elimina'): void {
    if (abiertos > 0)
      throw new InstalacionConLotesAbiertos(
        `La instalación tiene lotes abiertos y no ${accion}: muévalos antes, o inactívela.`,
      );
    if (lotes > 0) throw new InstalacionConHistoria(`La usó un lote que ya está cerrado y no ${accion}: inactívela.`);
  }

  /** @throws InstalacionDeOtraFinca o InstalacionInactiva si un lote de esa finca no puede entrar. */
  exigirQueReciba(localidadId: string): void {
    if (this.propiedades.localidadId !== localidadId)
      throw new InstalacionDeOtraFinca('La instalación es de otra finca que el lote.');
    if (!this.propiedades.activo) throw new InstalacionInactiva('La instalación está inactiva.');
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeInstalacion> {
    return { ...this.propiedades };
  }
}
