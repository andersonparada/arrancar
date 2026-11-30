import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TipoDeCambio } from '../../../../core/compartido/dominio/tipo-de-cambio.js';
import { MonedaNoDisponible, TipoAnteriorSinConfirmar } from '../../../../core/monedas/dominio/errores.js';
import { MONEDA_BASE } from '../../../../core/monedas/dominio/moneda.js';
import { convertirLineasAQuetzales } from '../../../dominio/conversion-de-moneda.js';
import { CombustibleEnMonedaExtranjera } from '../../../dominio/errores-de-moneda.js';
import type { SolicitudDeDocumento } from '../../dto/solicitud-de-documento.js';
import type { MonedasDelDocumento, TiposDeCambioDelDocumento } from '../../puertos/puertos-de-moneda.js';
import type { LineasResueltas } from './resolutor-de-lineas.js';

/** La moneda del documento y el tipo con que sus montos pasan a quetzales. */
export interface ConversionDelDocumento {
  moneda: string;
  /** Quetzales por una unidad de `moneda`, texto decimal (`"1"` en quetzales). */
  tipoDeCambio: string;
  /** El día del tipo usado; `null` en quetzales. */
  fechaDelTipoDeCambio: string | null;
  /** `null` en quetzales: no hay nada que convertir. */
  tipo: TipoDeCambio | null;
  avisos: string[];
}

export const EN_QUETZALES: ConversionDelDocumento = {
  moneda: MONEDA_BASE,
  tipoDeCambio: '1',
  fechaDelTipoDeCambio: null,
  tipo: null,
  avisos: [],
};

export interface DependenciasDelResolutorDeMoneda {
  monedas: MonedasDelDocumento;
  tiposDeCambio: TiposDeCambioDelDocumento;
}

type DatosDeMoneda = Pick<SolicitudDeDocumento, 'moneda' | 'fechaEmision' | 'confirmarTipoAnterior' | 'lineas'>;

/** Decide la moneda del documento y su tipo de cambio: el de la fecha de emisión (diseño de Multimoneda §4.1 y §7.3). */
export class ResolutorDeMoneda {
  constructor(private readonly dependencias: DependenciasDelResolutorDeMoneda) {}

  /**
   * @throws MonedaNoDisponible si la moneda no está entre las disponibles (o Multimoneda está apagado).
   * @throws CombustibleEnMonedaExtranjera si una línea lleva combustible.
   * @throws TipoDeCambioNoDisponible si no hay tipo utilizable para la fecha.
   * @throws TipoAnteriorSinConfirmar si se usaría un tipo anterior por falta de publicación y no se confirmó.
   */
  async resolver(operador: Operador, solicitud: DatosDeMoneda): Promise<ConversionDelDocumento> {
    const moneda = (solicitud.moneda ?? MONEDA_BASE).toUpperCase();
    if (moneda === MONEDA_BASE) return EN_QUETZALES;
    const disponibles = await this.dependencias.monedas.disponibles(operador);
    if (!disponibles.includes(moneda)) throw new MonedaNoDisponible(moneda);
    if (solicitud.lineas.some((linea) => linea.combustibleId !== null || linea.galones !== null)) {
      throw new CombustibleEnMonedaExtranjera();
    }
    const vigente = await this.dependencias.tiposDeCambio.vigente(moneda, solicitud.fechaEmision);
    if (vigente.motivoDelAnterior === 'falta_publicacion' && !solicitud.confirmarTipoAnterior) {
      throw new TipoAnteriorSinConfirmar(moneda, solicitud.fechaEmision, vigente.fechaDelTipo);
    }
    return {
      moneda,
      tipoDeCambio: vigente.referencia,
      fechaDelTipoDeCambio: vigente.fechaDelTipo,
      tipo: TipoDeCambio.crear(vigente.referencia),
      avisos: avisosDelTipo(vigente.motivoDelAnterior, vigente.fechaDelTipo, solicitud.fechaEmision),
    };
  }
}

function avisosDelTipo(motivo: string | null, fechaDelTipo: string, fechaEmision: string): string[] {
  if (motivo === null) return [];
  return [`No hay tipo de cambio publicado para el ${fechaEmision}; se usó el del ${fechaDelTipo}.`];
}

/**
 * Pasa las líneas a quetzales (las que escribió el usuario vienen en la moneda de la factura); `totalesEnMoneda` conserva
 * lo escrito. En quetzales las deja como están.
 */
export function convertirLineas(lineas: LineasResueltas, conversion: ConversionDelDocumento): LineasResueltas {
  if (!conversion.tipo) return lineas;
  return { ...lineas, escritas: convertirLineasAQuetzales(lineas.escritas, conversion.tipo) };
}
