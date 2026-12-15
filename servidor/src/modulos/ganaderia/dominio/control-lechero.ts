import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { LecheInvalida } from './errores-de-leche.js';
import { aCentilitros, deCentilitros } from './litros.js';

export const DESTINOS_DE_CONTROL = ['venta', 'terneros', 'descarte'] as const;
export type DestinoDeControl = (typeof DESTINOS_DE_CONTROL)[number];

export type ControlLecheroId = Identificador<'ControlLechero'>;

/** Lo que dice quien mide la leche de una hembra en un día (litros de `numeric(6,2)`: hasta 9,999.99). */
export interface DatosDeControl {
  fecha: string;
  litros: string;
  destino: DestinoDeControl;
}

/** Lo que cambia al corregir un control: sus datos y si hubo que forzar el retiro (lo decide el caso de uso). */
export interface CorreccionDeControl extends DatosDeControl {
  retiroForzado: boolean;
}

export interface PropiedadesDeControl extends DatosDeControl {
  id: ControlLecheroId;
  empresaId: Identificador<'Empresa'>;
  hembraId: string;
  /** Solo lo marca el caso de uso al aceptar el forzado de un retiro (`diseno-ganaderia.md` §3.7). */
  retiroForzado: boolean;
  jornadaId: string | null;
  /** El uuid que genera el cliente para que un reintento con mala señal no duplique el control (§12.3). */
  claveDeCaptura: string | null;
}

const MAXIMO_EN_CENTILITROS = 999999;

function revisar(datos: DatosDeControl): DatosDeControl {
  const centilitros = aCentilitros(datos.litros);
  if (centilitros <= 0 || centilitros > MAXIMO_EN_CENTILITROS)
    throw new LecheInvalida('Los litros del control van de 0.01 a 9,999.99.');
  return { ...datos, litros: deCentilitros(centilitros) };
}

/** Los litros de una hembra en un día (control lechero opcional, GP-6). No sustituye al ordeño: el tanque manda. */
export class ControlLechero extends Entidad<ControlLecheroId> {
  private constructor(private propiedades: PropiedadesDeControl) {
    super(propiedades.id);
  }

  /** @throws LecheInvalida si los litros no van de 0.01 a 9,999.99. */
  static registrar(
    empresaId: Identificador<'Empresa'>,
    hembraId: string,
    pedido: PropiedadesParaRegistrar,
  ): ControlLechero {
    const { retiroForzado, jornadaId, claveDeCaptura, ...datos } = pedido;
    return new ControlLechero({
      ...revisar(datos),
      empresaId,
      hembraId,
      retiroForzado,
      jornadaId,
      claveDeCaptura,
      id: Identificador.nuevo(),
    });
  }

  static reconstruir(propiedades: PropiedadesDeControl): ControlLechero {
    return new ControlLechero(propiedades);
  }

  /**
   * Corrige la fecha, los litros o el destino.
   * @throws LecheInvalida si los litros no sirven.
   * @throws CambioSinEfecto si todo queda igual.
   */
  corregir({ retiroForzado, ...cambios }: CorreccionDeControl): void {
    const nuevos = revisar(cambios);
    const { fecha, litros, destino } = this.propiedades;
    const igual =
      fecha === nuevos.fecha &&
      destino === nuevos.destino &&
      aCentilitros(litros) === aCentilitros(nuevos.litros) &&
      this.propiedades.retiroForzado === retiroForzado;
    if (igual) throw new CambioSinEfecto('El control lechero ya tiene esos datos.');
    this.propiedades = { ...this.propiedades, ...nuevos, retiroForzado };
  }

  /** Si lo guardado dice lo mismo que lo pedido: es la comparación de un reintento con la misma clave. */
  coincideCon(pedido: DatosDeControl & { hembraId: string; jornadaId: string | null }): boolean {
    const { hembraId, fecha, litros, destino, jornadaId } = this.propiedades;
    return (
      hembraId === pedido.hembraId &&
      fecha === pedido.fecha &&
      destino === pedido.destino &&
      jornadaId === pedido.jornadaId &&
      aCentilitros(litros) === aCentilitros(pedido.litros)
    );
  }

  /** Copia de solo lectura de sus propiedades, para guardarlo. */
  instantanea(): Readonly<PropiedadesDeControl> {
    return { ...this.propiedades };
  }
}

/** Lo que pide registrar un control: los datos, la jornada y la clave de captura, y si se forzó un retiro. */
export interface PropiedadesParaRegistrar extends DatosDeControl {
  retiroForzado: boolean;
  jornadaId: string | null;
  claveDeCaptura: string | null;
}
