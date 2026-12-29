import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  contadasEnElRecargo,
  partesDeLaManana,
  precioDeLaHora,
  tarifaPorHora,
} from '../../../dominio/asueto-a-destajo.js';
import { CLASE_EN_DESCANSO } from '../../../dominio/datos-de-novedad.js';
import { DiaComunNoSeResuelveAsi, loProducido } from '../../../dominio/dias-comunes-en-descanso.js';
import { seCorrigeEn } from '../../dias-comunes-en-descanso.js';
import type { PendienteDeDestajo } from '../../pendientes-de-destajo.js';
import type { ConsultasDeDiasComunes, DiaAnotado } from '../../puertos/puertos-de-dias-comunes.js';
import type { ConsultasDeNovedades } from '../../puertos/puertos-de-novedades.js';
import { horaDeLoProducido } from '../../valor-de-lo-producido.js';
import { conSuUnidad } from '../../impresion/escritura-de-la-cuenta.js';
import type { ArreglosDeDiaComun, ContextoDelArreglo } from './arreglos-de-dia-comun.js';

export interface LoDeLaTarde {
  /** Las unidades de la tarde; '0' si no trabajó en la tarde. */
  cantidad: string;
  /** Las horas trabajadas en la tarde; con unidades, obligatorias. */
  horas: string | null;
  /** Se quitan menos unidades de las que dicen las horas con recargo, y quien resuelve lo confirmó. */
  confirmaDeMenos?: boolean | undefined;
}

/** Las salidas de lo trabajado a destajo en asueto, medio asueto o descanso (PL-MED). */
export class ArreglosDeDestajo {
  constructor(
    private readonly arreglos: ArreglosDeDiaComun,
    private readonly diasComunes: Pick<ConsultasDeDiasComunes, 'conceptoDeDescanso'>,
    private readonly consultas: Pick<ConsultasDeNovedades, 'condicionDeLaFecha' | 'precioPorUnidad'>,
  ) {}

  /** A las horas con recargo se les pone lo que se produjo en ellas. */
  async anotarLoProducido(
    dia: PendienteDeDestajo,
    { conceptoId, cantidad }: { conceptoId: string; cantidad: string },
    contexto: ContextoDelArreglo,
  ): Promise<void> {
    const condicion = await this.consultas.condicionDeLaFecha(dia.trabajadorId, dia.fecha);
    const horas = dia.anotado.reduce((suma, novedad) => suma + aCentavos(novedad.cantidad ?? '0'), 0);
    const pedido = { condicionId: condicion!.condicionId, conceptoId, cantidad, horas };
    const { precio, producido } = await horaDeLoProducido(this.consultas, pedido);
    await this.arreglos.corregir(dia.anotado, contexto, (novedad) => {
      novedad.conPrecioDeLoPagado(precio);
      novedad.deLoProducido(producido);
    });
  }

  /** Hizo otra labor, por hora o por día: su tarifa pactada es el precio de las horas. */
  async otraLabor(
    dia: PendienteDeDestajo,
    { tarifa, por }: { tarifa: string; por: 'hora' | 'dia' },
    contexto: ContextoDelArreglo,
  ): Promise<void> {
    const precio = tarifaPorHora(tarifa, por, dia.jornada);
    await this.arreglos.corregir(dia.anotado, contexto, (novedad) => novedad.conPrecioDeLoPagado(precio));
  }

  /**
   * Reparte las unidades de un medio asueto: lo de la tarde pasa a horas con recargo con lo producido y lo demás queda como
   * unidades de la mañana. Sin nada de la tarde, solo se anota que son de la mañana. Si el día ya tiene horas con recargo,
   * lo de la tarde ya está en ellas: solo se quita de las unidades.
   * @throws DiaComunNoSeResuelveAsi
   */
  async repartirLaTarde(dia: PendienteDeDestajo, tarde: LoDeLaTarde, contexto: ContextoDelArreglo): Promise<void> {
    exigirSinMontoPorResponder(dia);
    const deLaTarde = aCentavos(tarde.cantidad);
    if (dia.conRecargo.length > 0) exigirLoYaContado(dia, deLaTarde, tarde.confirmaDeMenos === true);
    if (deLaTarde === 0) return this.todoDeLaManana(dia, contexto);
    if (dia.conRecargo.length > 0) return this.quitarLaTarde(dia, deLaTarde, contexto);
    const { total, conceptoId, unidad } = exigirReparto(dia, deLaTarde);
    const horas = aCentavos(tarde.horas ?? '0');
    if (horas <= 0) throw new DiaComunNoSeResuelveAsi(`Escriba las horas que ${dia.nombre} trabajó en la tarde.`);
    const pagado = dia.anotado.reduce((suma, novedad) => suma + aCentavos(novedad.pagado), 0);
    const anuladas = dia.anotado.map(({ novedadId }) => novedadId);
    await this.arreglos.anular(dia, dia.anotado, contexto);
    const mananaId = await this.anotarLaManana(dia, { cantidad: total - deLaTarde, conceptoId }, contexto);
    const { trabajadorId, fecha } = dia;
    const solicitud = {
      trabajadorId,
      fecha,
      clase: CLASE_EN_DESCANSO,
      conceptoId: await this.diasComunes.conceptoDeDescanso(),
      cantidad: deCentavos(horas),
    } as const;
    const precio = precioDeLaHora(Math.round((pagado * deLaTarde) / total), horas);
    const producido = { cantidad: deCentavos(deLaTarde), unidad };
    await this.arreglos.anotar(solicitud, { precio, producido, reemplaza: { anuladas, mananaId } }, contexto);
  }

  private async quitarLaTarde(dia: PendienteDeDestajo, deLaTarde: number, contexto: ContextoDelArreglo) {
    const { total, conceptoId } = exigirReparto(dia, deLaTarde);
    await this.arreglos.anular(dia, dia.anotado, contexto);
    await this.anotarLaManana(dia, { cantidad: total - deLaTarde, conceptoId }, contexto);
  }

  private async anotarLaManana(
    { trabajadorId, fecha, mananaDicha, anotado }: PendienteDeDestajo,
    { cantidad, conceptoId }: { cantidad: number; conceptoId: string },
    contexto: ContextoDelArreglo,
  ): Promise<string | null> {
    if (cantidad === 0) return null;
    const solicitud = { trabajadorId, fecha, clase: 'unidades', conceptoId, cantidad: deCentavos(cantidad) } as const;
    const [parteDelDia] = partesDeLaManana(1, mananaDicha);
    const observaciones = anotado[0]!.observaciones ?? null;
    const copiado = { precio: null, producido: null, parteDelDia: parteDelDia! };
    return this.arreglos.anotar({ ...solicitud, observaciones }, copiado, contexto);
  }

  private async todoDeLaManana(dia: PendienteDeDestajo, contexto: ContextoDelArreglo): Promise<void> {
    const partes = partesDeLaManana(dia.anotado.length, dia.mananaDicha);
    let i = 0;
    await this.arreglos.corregir(dia.anotado, contexto, (novedad) => novedad.deLaManana(partes[i++]!));
  }
}

/** @throws DiaComunNoSeResuelveAsi */
function exigirSinMontoPorResponder({ nombre, montosSinResponder }: PendienteDeDestajo): void {
  if (montosSinResponder.length === 0) return;
  throw new DiaComunNoSeResuelveAsi(`Diga primero si el monto de ese día de ${nombre} es el recargo de la tarde.`);
}

/**
 * De las unidades de un día con horas con recargo no se quitan más de las que esas horas dicen (el trabajador las perdería);
 * menos se puede, confirmándolo, porque parte podría pagarse dos veces.
 * @throws DiaComunNoSeResuelveAsi
 */
function exigirLoYaContado(dia: PendienteDeDestajo, deLaTarde: number, confirmado: boolean): void {
  const contadas = contadasEnElRecargo(dia);
  if (deLaTarde === contadas || (deLaTarde < contadas && confirmado)) return;
  const unidad = dia.sinParte[0]?.unidad ?? 'unidad';
  const enPalabras = (centesimas: number) => conSuUnidad(deCentavos(centesimas), unidad);
  if (deLaTarde > contadas) {
    const dicen = contadas > 0 ? `dicen ${enPalabras(contadas)}` : 'no dicen que se haya producido ninguna de estas';
    throw new DiaComunNoSeResuelveAsi(
      `Las horas con recargo de ${dia.nombre} ${dicen}; no puede quitar ${enPalabras(deLaTarde)}.`,
    );
  }
  throw new DiaComunNoSeResuelveAsi(
    `Las horas con recargo de ${dia.nombre} dicen ${enPalabras(contadas)} y va a quitar ${enPalabras(deLaTarde)}: ` +
      'parte podría pagarse dos veces. Confírmelo para continuar.',
  );
}

/** @throws DiaComunNoSeResuelveAsi si no se puede partir lo anotado. */
function exigirReparto(dia: PendienteDeDestajo, deLaTarde: number) {
  exigirQueSePuedaPartir(dia);
  const producido = loProducido(dia.anotado);
  const conceptos = new Set(dia.anotado.map(({ conceptoId }) => conceptoId));
  if (!producido || conceptos.size !== 1) {
    throw new DiaComunNoSeResuelveAsi(
      `${dia.nombre} tiene unidades de varios conceptos: en «Novedades» deje las de la mañana y anote las de la tarde en «Trabajo en descanso o asueto» con lo producido.`,
    );
  }
  const total = aCentavos(producido.cantidad);
  if (deLaTarde > total) {
    throw new DiaComunNoSeResuelveAsi(`Las unidades de la tarde de ${dia.nombre} no pueden pasar de las del día.`);
  }
  return { total, unidad: producido.unidad, conceptoId: dia.anotado[0]!.conceptoId };
}

/** Lo de una jornada o de El día no separa la tarde; y sin recibo no se sabe cuánto vale. */
function exigirQueSePuedaPartir(dia: { nombre: string; anotado: DiaAnotado[] }): void {
  const donde = seCorrigeEn(dia);
  if (donde !== null) {
    const modulo = donde === 'jornada' ? 'la jornada de cuadrilla' : 'El día de la cuadrilla';
    throw new DiaComunNoSeResuelveAsi(
      `Las unidades de ${dia.nombre} se anotaron desde ${modulo}, que no separa la tarde: quite ese día allí, anótelas en «Novedades» y vuelva a calcular.`,
    );
  }
  if (dia.anotado.some(({ pagado }) => aCentavos(pagado) <= 0)) {
    throw new DiaComunNoSeResuelveAsi(`Calcule la planilla que paga ese día antes de resolver el de ${dia.nombre}.`);
  }
}
