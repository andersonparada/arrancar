import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { InventarioInvalido, InventarioNoEnCurso } from './errores-de-inventario.js';

export type InventarioId = Identificador<'InventarioFisico'>;
export type EstadoDeInventario = 'en_curso' | 'cerrado' | 'anulado';

const PARTICIPANTES_MAXIMO = 500;
const OBSERVACIONES_MAXIMO = 500;
const MOTIVO_MAXIMO = 300;

/** Lo que escribe quien abre el inventario. */
export interface DatosDeInventario {
  /** `null` = toda la empresa. */
  localidadId: string | null;
  fechaDeInicio: string;
  participantes: string;
  observaciones: string | null;
}

export interface PropiedadesDeInventario extends DatosDeInventario {
  id: InventarioId;
  empresaId: Identificador<'Empresa'>;
  numero: number;
  anioDeNumero: number;
  estado: EstadoDeInventario;
  cerradoEn: Date | null;
  cerradoPor: string | null;
  anuladoEn: Date | null;
  anuladoPor: string | null;
  motivoDeAnulacion: string | null;
}

function textoObligatorio(valor: string, { nombre, maximo }: { nombre: string; maximo: number }): string {
  const limpio = valor.trim();
  if (!limpio) throw new InventarioInvalido(`Escriba ${nombre}.`);
  if (limpio.length > maximo) throw new InventarioInvalido(`${nombre} no puede pasar de ${maximo} caracteres.`);
  return limpio;
}

function observacionesLimpias(valor: string | null): string | null {
  const limpio = valor?.trim() ?? '';
  if (limpio.length > OBSERVACIONES_MAXIMO)
    throw new InventarioInvalido(`Las observaciones no pueden pasar de ${OBSERVACIONES_MAXIMO} caracteres.`);
  return limpio === '' ? null : limpio;
}

/**
 * El conteo físico de los activos de una localidad (o de toda la empresa), diseño §3.9. Nace `en_curso`; se cierra con
 * las propuestas de baja y traslado, o se anula mientras siga en curso.
 */
export class Inventario extends Entidad<InventarioId> {
  private constructor(private propiedades: PropiedadesDeInventario) {
    super(propiedades.id);
  }

  /**
   * @throws InventarioInvalido si la fecha es futura o faltan los participantes.
   */
  static abrir(
    entrada: { empresaId: Identificador<'Empresa'>; numero: number; anioDeNumero: number },
    datos: DatosDeInventario,
    hoy: string,
  ): Inventario {
    if (datos.fechaDeInicio > hoy) throw new InventarioInvalido('La fecha del inventario no puede ser futura.');
    return new Inventario({
      ...entrada,
      id: Identificador.nuevo(),
      localidadId: datos.localidadId,
      fechaDeInicio: datos.fechaDeInicio,
      participantes: textoObligatorio(datos.participantes, { nombre: 'quiénes cuentan', maximo: PARTICIPANTES_MAXIMO }),
      observaciones: observacionesLimpias(datos.observaciones),
      estado: 'en_curso',
      cerradoEn: null,
      cerradoPor: null,
      anuladoEn: null,
      anuladoPor: null,
      motivoDeAnulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeInventario): Inventario {
    return new Inventario(propiedades);
  }

  /** @throws InventarioNoEnCurso si ya se cerró o se anuló. */
  exigirEnCurso(): void {
    if (this.propiedades.estado !== 'en_curso') throw new InventarioNoEnCurso();
  }

  /** @throws InventarioNoEnCurso si ya se cerró o se anuló. */
  cerrar({ usuarioId, ahora }: { usuarioId: string; ahora: Date }): void {
    this.exigirEnCurso();
    this.propiedades = { ...this.propiedades, estado: 'cerrado', cerradoEn: ahora, cerradoPor: usuarioId };
  }

  /**
   * @throws InventarioNoEnCurso si ya se cerró o se anuló (un inventario cerrado no se anula).
   * @throws InventarioInvalido si falta el motivo.
   */
  anular({ motivo, usuarioId, ahora }: { motivo: string; usuarioId: string; ahora: Date }): void {
    this.exigirEnCurso();
    const limpio = textoObligatorio(motivo, { nombre: 'el motivo de la anulación', maximo: MOTIVO_MAXIMO });
    this.propiedades = {
      ...this.propiedades,
      estado: 'anulado',
      anuladoEn: ahora,
      anuladoPor: usuarioId,
      motivoDeAnulacion: limpio,
    };
  }

  instantanea(): Readonly<PropiedadesDeInventario> {
    return { ...this.propiedades };
  }
}
