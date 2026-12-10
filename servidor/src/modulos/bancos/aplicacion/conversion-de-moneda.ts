import type { AvisoDeBancos } from '../../core/contratos/bancos.contratos.js';
import { TipoDeCambio, TipoDeCambioInvalido } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { TipoAnteriorSinConfirmar } from '../../core/monedas/dominio/errores.js';
import { MONEDA_BASE } from '../../core/monedas/dominio/moneda.js';
import { deCentavos } from '../dominio/centavos.js';
import {
  convertirMonto,
  enQuetzales,
  tipoDeCambioDeducido,
  type ConversionDeMovimiento,
  type TipoParaConvertir,
} from '../dominio/conversion-de-movimiento.js';
import { MonedaDeLaCuentaDistinta, TipoRealDistintoDeLaReferencia } from '../dominio/errores-de-moneda.js';
import {
  calcularPatas,
  desviacionEnPorcentaje,
  superaLaDesviacionPermitida,
  tipoRealDeducido,
  type PataDeReferencia,
  type PatasDeTransferencia,
} from '../dominio/patas-de-transferencia.js';
import type { ConversionAcordada } from './dto/movimiento.dto.js';
import type { TiposDeCambioDeBancos } from './puertos/puertos-de-moneda.js';
import type { ConsultasMovimientos } from './puertos/consultas-movimientos.js';

export interface DependenciasDeConversion {
  perfiles: Pick<ConsultasMovimientos, 'perfilDe'>;
  tiposDeCambio: TiposDeCambioDeBancos;
}

/** Lo que hace falta para saber en qué moneda va un movimiento y cuánto vale en quetzales. */
export interface PeticionDeConversion {
  cuentaBancariaId: string;
  /** La fecha del tipo: la del movimiento (o el corte, en un saldo inicial). */
  fecha: string;
  /** En la moneda de la cuenta. */
  monto: string;
  confirmarTipoAnterior?: boolean;
  /** Las órdenes de otro módulo declaran la moneda que esperan de la cuenta (por omisión, quetzales). */
  monedaEsperada?: string;
  acordado?: ConversionAcordada;
}

export type ConversionResuelta = ConversionDeMovimiento & { avisos: AvisoDeBancos[] };

export interface PeticionDeTransferencia {
  cuentaOrigenId: string;
  cuentaDestinoId: string;
  fecha: string;
  monto: string;
  montoDestino: string | null;
  confirmarTipoAnterior?: boolean;
  /** Acepta que lo escrito se aleje de la referencia del día más del 2 %. */
  confirmarDiferencia?: boolean;
}

const avisoDelTipoAnterior = (fecha: string, fechaDelTipo: string): AvisoDeBancos => ({
  codigo: 'tipo_de_cambio_anterior',
  mensaje: `No hay tipo de cambio publicado para el ${fecha}; se usó el del ${fechaDelTipo}.`,
});

/**
 * Decide la moneda de un movimiento y su equivalente en quetzales (diseño de Multimoneda §7.2): la cuenta en quetzales no
 * convierte nada y no consulta ningún tipo; la extranjera usa la referencia de la fecha, o lo que un módulo de origen
 * acordó. Es el único lugar de Bancos que habla con `tiposDeCambio`.
 */
export class ConversionDeMoneda {
  constructor(private readonly dependencias: DependenciasDeConversion) {}

  /**
   * @throws MonedaDeLaCuentaDistinta si una orden esperaba otra moneda; TipoDeCambioNoDisponible, TipoAnteriorSinConfirmar o
   *   TipoDeCambioInvalido si el tipo no sirve.
   */
  async delMovimiento(peticion: PeticionDeConversion): Promise<ConversionResuelta> {
    const { moneda } = await this.dependencias.perfiles.perfilDe(peticion.cuentaBancariaId);
    if (peticion.monedaEsperada !== undefined && peticion.monedaEsperada !== moneda) {
      throw new MonedaDeLaCuentaDistinta({ esperada: peticion.monedaEsperada, cuenta: moneda });
    }
    if (moneda === MONEDA_BASE) return { ...enQuetzales(peticion.monto), avisos: [] };
    if (peticion.acordado?.tipoDeCambio || peticion.acordado?.montoEnQuetzalesCentavos) {
      return { ...acordada(moneda, peticion), avisos: [] };
    }
    const { referencia, avisos } = await this.referenciaDe(moneda, peticion);
    return { ...convertirMonto(peticion.monto, referencia), avisos };
  }

  /**
   * Las dos patas de una transferencia: cada una al tipo de referencia del día y el diferencial de la conversión.
   * @throws MontoDestinoObligatorio, MontoDestinoNoCoincide, TipoRealDistintoDeLaReferencia y los de `delMovimiento`.
   */
  async deLaTransferencia(
    peticion: PeticionDeTransferencia,
  ): Promise<{ patas: PatasDeTransferencia; avisos: AvisoDeBancos[] }> {
    const { perfiles } = this.dependencias;
    const [origen, destino] = await Promise.all([
      perfiles.perfilDe(peticion.cuentaOrigenId),
      perfiles.perfilDe(peticion.cuentaDestinoId),
    ]);
    const patasDeOrigen = await this.pataDe(origen.moneda, peticion);
    const patasDeDestino = await this.pataDe(destino.moneda, peticion);
    const patas = calcularPatas({
      monto: peticion.monto,
      montoDestino: peticion.montoDestino,
      origen: patasDeOrigen.pata,
      destino: patasDeDestino.pata,
    });
    exigirDiferenciaConfirmada(patas, peticion);
    return { patas, avisos: sinRepetir([...patasDeOrigen.avisos, ...patasDeDestino.avisos]) };
  }

  private async pataDe(
    moneda: string,
    peticion: PeticionDeTransferencia,
  ): Promise<{ pata: PataDeReferencia; avisos: AvisoDeBancos[] }> {
    if (moneda === MONEDA_BASE) return { pata: { moneda, referencia: null }, avisos: [] };
    const { referencia, avisos } = await this.referenciaDe(moneda, peticion);
    return { pata: { moneda, referencia }, avisos };
  }

  private async referenciaDe(
    moneda: string,
    { fecha, confirmarTipoAnterior }: { fecha: string; confirmarTipoAnterior?: boolean },
  ): Promise<{ referencia: TipoParaConvertir; avisos: AvisoDeBancos[] }> {
    const vigente = await this.dependencias.tiposDeCambio.vigente(moneda, fecha);
    if (vigente.motivoDelAnterior === 'falta_publicacion' && !confirmarTipoAnterior) {
      throw new TipoAnteriorSinConfirmar(moneda, fecha, vigente.fechaDelTipo);
    }
    const referencia = { moneda, tipo: TipoDeCambio.crear(vigente.referencia), fechaDelTipo: vigente.fechaDelTipo };
    const anterior = vigente.motivoDelAnterior !== null;
    return { referencia, avisos: anterior ? [avisoDelTipoAnterior(fecha, vigente.fechaDelTipo)] : [] };
  }
}

/**
 * Lo que acordó un módulo de origen (un pago cruzado): el tipo y/o los quetzales que de verdad salieron o entraron. Con
 * solo los quetzales, el tipo se deduce; con el tipo y los quetzales, mandan los quetzales.
 */
function acordada(moneda: string, { monto, acordado }: PeticionDeConversion): ConversionDeMovimiento {
  const centavos = acordado?.montoEnQuetzalesCentavos;
  const quetzales = centavos === undefined ? undefined : deCentavos(centavos);
  const tipo = tipoAcordado(acordado?.tipoDeCambio, { quetzales, monto });
  const conversion = convertirMonto(monto, { moneda, tipo, fechaDelTipo: null });
  return quetzales === undefined ? conversion : { ...conversion, montoEnQuetzales: quetzales };
}

/** El tipo que escribió el módulo de origen o, sin él, el que resulta de dividir los quetzales entre el monto. */
function tipoAcordado(texto: string | undefined, { quetzales, monto }: { quetzales?: string; monto: string }) {
  if (texto) return TipoDeCambio.crear(texto);
  const deducido = tipoDeCambioDeducido(quetzales ?? '0', monto);
  if (!deducido) throw new TipoDeCambioInvalido(quetzales ?? '');
  return deducido;
}

function exigirDiferenciaConfirmada(patas: PatasDeTransferencia, peticion: PeticionDeTransferencia): void {
  if (patas.origen.moneda === patas.destino.moneda || peticion.confirmarDiferencia) return;
  if (!superaLaDesviacionPermitida(patas)) return;
  throw new TipoRealDistintoDeLaReferencia({
    tipoReal: tipoRealDeducido(patas, peticion.monto),
    porcentaje: desviacionEnPorcentaje(patas),
  });
}

const sinRepetir = (avisos: AvisoDeBancos[]): AvisoDeBancos[] => [
  ...new Map(avisos.map((aviso) => [aviso.mensaje, aviso])).values(),
];
