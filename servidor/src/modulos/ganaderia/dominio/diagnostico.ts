import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { DiagnosticoInvalido } from './errores-de-reproduccion.js';
import type { ResultadoDeDiagnostico } from './estado-reproductivo.js';

export const METODOS_DE_DIAGNOSTICO = ['palpacion', 'ecografia', 'otro'] as const;
export type MetodoDeDiagnostico = (typeof METODOS_DE_DIAGNOSTICO)[number];

export const RESULTADOS_DE_DIAGNOSTICO = [
  'prenada',
  'vacia',
  'dudosa',
] as const satisfies readonly ResultadoDeDiagnostico[];

export type DiagnosticoId = Identificador<'Diagnostico'>;

/** El día de gestación más alto que admite la base (`check` 0–300). */
export const MAXIMO_DE_DIAS_DE_GESTACION = 300;

/** Lo que dice quien diagnostica. */
export interface DatosDeDiagnostico {
  fecha: string;
  metodo: MetodoDeDiagnostico;
  resultado: ResultadoDeDiagnostico;
  /** Solo si está preñada: cuántos días de gestación tenía ese día. */
  diasDeGestacion: number | null;
  servicioId: string | null;
  jornadaId: string | null;
  /** El uuid que genera el cliente para que un reintento con mala señal no duplique el diagnóstico (§12.3). */
  claveDeCaptura: string | null;
}

export interface PropiedadesDeDiagnostico extends DatosDeDiagnostico {
  id: DiagnosticoId;
  empresaId: Identificador<'Empresa'>;
  hembraId: string;
  /** Calculada al guardar con la gestación de la especie; nula si no está preñada. */
  fechaProbableDeParto: string | null;
}

/** El diagnóstico de preñez de una hembra. Sus reglas van aquí. */
export class Diagnostico extends Entidad<DiagnosticoId> {
  private constructor(private readonly propiedades: PropiedadesDeDiagnostico) {
    super(propiedades.id);
  }

  /**
   * @throws DiagnosticoInvalido si el método o el resultado no existen, o si los días de gestación no van con el
   *   resultado: solo una hembra preñada los lleva, de 0 a 300.
   */
  static registrar(
    empresaId: Identificador<'Empresa'>,
    hembraId: string,
    datos: DatosDeDiagnostico & { fechaProbableDeParto: string | null },
  ): Diagnostico {
    if (!METODOS_DE_DIAGNOSTICO.includes(datos.metodo)) throw new DiagnosticoInvalido('El método no existe.');
    if (!RESULTADOS_DE_DIAGNOSTICO.includes(datos.resultado)) throw new DiagnosticoInvalido('El resultado no existe.');
    exigirDiasSegunElResultado(datos);
    const id = Identificador.nuevo<'Diagnostico'>();
    return new Diagnostico({ ...datos, id, empresaId, hembraId });
  }

  static reconstruir(propiedades: PropiedadesDeDiagnostico): Diagnostico {
    return new Diagnostico(propiedades);
  }

  /** Si lo guardado dice lo mismo que lo pedido: es la comparación de un reintento con la misma clave. */
  coincideCon(pedido: DatosDeDiagnostico & { hembraId: string }): boolean {
    const { hembraId, fecha, metodo, resultado, diasDeGestacion, servicioId, jornadaId } = this.propiedades;
    return (
      hembraId === pedido.hembraId &&
      fecha === pedido.fecha &&
      metodo === pedido.metodo &&
      resultado === pedido.resultado &&
      diasDeGestacion === pedido.diasDeGestacion &&
      servicioId === pedido.servicioId &&
      jornadaId === pedido.jornadaId
    );
  }

  /** Copia de solo lectura de sus propiedades, para guardarlo. */
  instantanea(): Readonly<PropiedadesDeDiagnostico> {
    return { ...this.propiedades };
  }
}

function exigirDiasSegunElResultado({ resultado, diasDeGestacion }: DatosDeDiagnostico): void {
  if (resultado !== 'prenada') {
    if (diasDeGestacion !== null)
      throw new DiagnosticoInvalido('Los días de gestación solo se anotan cuando la hembra está preñada.');
    return;
  }
  if (diasDeGestacion === null) throw new DiagnosticoInvalido('Anote los días de gestación de la hembra preñada.');
  if (!Number.isInteger(diasDeGestacion) || diasDeGestacion < 0 || diasDeGestacion > MAXIMO_DE_DIAS_DE_GESTACION)
    throw new DiagnosticoInvalido(`Los días de gestación van de 0 a ${MAXIMO_DE_DIAS_DE_GESTACION}.`);
}
