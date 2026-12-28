import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { anulado, type AnulacionDeRegistro, type MarcasDeAnulacion } from './anulacion-de-registro.js';
import { CamadaInvalida } from './errores-de-reproduccion.js';

/** Por qué una camada se cierra sin destetar a nadie: se perdió, o los lechones ya se habían vendido o pasado. */
export const SIN_DESTETADOS = ['murieron', 'vendidos_o_pasados'] as const;
export type SinDestetados = (typeof SIN_DESTETADOS)[number];

/** Tope de lechones de un destete: más de los que pare una cerda, porque puede criar ajenos. */
export const MAXIMO_DESTETADOS = 60;

/** Lo que dice quien desteta la camada de una cerda. */
export interface DatosDeDesteteDeCamada {
  fecha: string;
  cabezas: number;
  pesoTotalKg: string | null;
  /** Solo con cero cabezas. */
  sinDestetados: SinDestetados | null;
}

/** De qué lote salieron los lechones, a cuál pasaron y el par de filas del libro que lo anota. */
export interface PasoDelDestete {
  loteDeOrigenId: string | null;
  loteDeDestinoId: string | null;
  parId: string | null;
}

export interface PropiedadesDeDesteteDeCamada extends DatosDeDesteteDeCamada, PasoDelDestete, MarcasDeAnulacion {
  id: Identificador<'DesteteDeCamada'>;
  empresaId: Identificador<'Empresa'>;
  madreId: string;
  partoId: string;
  claveDeCaptura: string;
}

export type NuevoDesteteDeCamada = DatosDeDesteteDeCamada &
  PasoDelDestete & { madreId: string; partoId: string; claveDeCaptura: string };

/**
 * @throws CamadaInvalida si las cabezas no van de 0 a 60, hay peso sin cabezas o no positivo, o el motivo de «ninguno»
 *   no va justo cuando las cabezas son cero.
 */
export function exigirDatosDeDestete({ cabezas, pesoTotalKg, sinDestetados }: DatosDeDesteteDeCamada): void {
  if (!Number.isInteger(cabezas) || cabezas < 0 || cabezas > MAXIMO_DESTETADOS)
    throw new CamadaInvalida(`Los destetados van de 0 a ${MAXIMO_DESTETADOS}, sin decimales.`);
  if (pesoTotalKg !== null && (cabezas === 0 || !(Number(pesoTotalKg) > 0)))
    throw new CamadaInvalida('El peso se anota solo con lechones destetados y debe ser mayor que cero.');
  if ((cabezas === 0) !== (sinDestetados !== null))
    throw new CamadaInvalida('Si no destetó ninguno, diga si murieron todos o si ya los vendió o los pasó.');
}

/** El destete de la camada de una cerda (uno vigente por parto). No se borra: se anula. */
export class DesteteDeCamada extends Entidad<Identificador<'DesteteDeCamada'>> {
  private constructor(private propiedades: PropiedadesDeDesteteDeCamada) {
    super(propiedades.id);
  }

  static registrar(empresaId: Identificador<'Empresa'>, datos: NuevoDesteteDeCamada): DesteteDeCamada {
    exigirDatosDeDestete(datos);
    const marcas = { estado: 'vigente', anuladoEn: null, anuladoPor: null, motivoDeAnulacion: null } as const;
    return new DesteteDeCamada({ ...datos, ...marcas, empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeDesteteDeCamada): DesteteDeCamada {
    return new DesteteDeCamada(propiedades);
  }

  /** @throws CambioSinEfecto si ya estaba anulado; MotivoMuyCorto si el motivo no sirve. */
  anular(anulacion: AnulacionDeRegistro): void {
    this.propiedades = anulado(this.propiedades, anulacion, 'El destete');
  }

  /**
   * Si lo guardado dice lo mismo que lo pedido: la comparación de un reintento. Los lotes que la solicitud no dijo no
   * se comparan.
   */
  coincideCon(pedido: DatosDeDesteteDeCamada & { partoId: string } & Omit<PasoDelDestete, 'parId'>): boolean {
    const { partoId, fecha, cabezas, pesoTotalKg, sinDestetados } = this.propiedades;
    const mismoPeso = Number(pesoTotalKg ?? 0) === Number(pedido.pesoTotalKg ?? 0);
    const datos = partoId === pedido.partoId && fecha === pedido.fecha && cabezas === pedido.cabezas;
    return datos && mismoPeso && sinDestetados === pedido.sinDestetados && this.coincidenLosLotes(pedido);
  }

  private coincidenLosLotes({ loteDeOrigenId, loteDeDestinoId }: Omit<PasoDelDestete, 'parId'>): boolean {
    const origen = loteDeOrigenId === null || loteDeOrigenId === this.propiedades.loteDeOrigenId;
    return origen && (loteDeDestinoId === null || loteDeDestinoId === this.propiedades.loteDeDestinoId);
  }

  instantanea(): Readonly<PropiedadesDeDesteteDeCamada> {
    return { ...this.propiedades };
  }
}
