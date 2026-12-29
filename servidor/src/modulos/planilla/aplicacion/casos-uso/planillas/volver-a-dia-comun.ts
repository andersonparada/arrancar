import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { CLASE_EN_DESCANSO } from '../../../dominio/datos-de-novedad.js';
import { DiaComunNoSeResuelveAsi } from '../../../dominio/dias-comunes-en-descanso.js';
import type { TipoDePago } from '../../../dominio/datos-de-puesto.js';
import type { SolicitudDeNovedad } from '../../dto/novedad.dto.js';
import type { ConsultasDeDiasComunes, DiaComunAnulado } from '../../puertos/puertos-de-dias-comunes.js';
import type { ConsultasDeNovedades } from '../../puertos/puertos-de-novedades.js';
import type { RecargoEnDiaComun } from '../../recargos-en-dia-comun.js';
import { exigirEscritoAMano, type ArreglosDeDiaComun, type ContextoDelArreglo } from './arreglos-de-dia-comun.js';
import { A_BORRADOR, comoAnotarElMedioAsuetoADestajo } from './mensajes-de-dia-comun.js';
import { loReemplazado, type LoReemplazado } from './reemplazo-del-recargo.js';

/** Medio día en diezmilésimas de la parte que representan unas horas. */
const MEDIA_PARTE = 50;
const DIA_COMPLETO = 100;

/** El recargo que sobra se anula y lo trabajado queda como día común, con lo que decía antes de recargarlo. */
export class VolverADiaComun {
  constructor(
    private readonly arreglos: ArreglosDeDiaComun,
    private readonly diasComunes: Pick<
      ConsultasDeDiasComunes,
      'reemplazos' | 'anulados' | 'conceptoDeJornal' | 'conceptoDeDescanso'
    >,
    private readonly consultas: Pick<ConsultasDeNovedades, 'condicionDeLaFecha'>,
  ) {}

  /** @throws DiaComunNoSeResuelveAsi si no se sabe qué día común anotar. */
  async ejecutar(recargo: RecargoEnDiaComun, contexto: ContextoDelArreglo): Promise<void> {
    // Lo de una jornada o de El día se corrige allí, no aquí.
    exigirEscritoAMano(recargo);
    const condicion = await this.consultas.condicionDeLaFecha(recargo.trabajadorId, recargo.fecha);
    const tipoDePago = condicion?.tipoDePago;
    const medioAsuetoADestajo = recargo.descanso === 'mas_de_medio_dia' && esPorProduccion(recargo, tipoDePago);
    const reemplazado = await loReemplazado(this.diasComunes, { ...recargo, medioAsuetoADestajo });
    exigirQueSeSepa(recargo, { anulados: reemplazado.comunes, tipoDePago });
    await this.arreglos.anular(recargo, recargo.anotado, contexto);
    if (recargo.descanso === 'mas_de_medio_dia') return this.partirElMedioAsueto(recargo, reemplazado, contexto);
    if (reemplazado.comunes.length > 0) return this.reponer(recargo, reemplazado, contexto);
    // El sueldo ya incluye el día: solo sobraba el recargo.
    if (tipoDePago !== 'sueldo') await this.anotarLasHoras(recargo, contexto);
  }

  /** Repone lo anulado; la mañana que agregó el botón se quita para no contarla dos veces. */
  private async reponer(recargo: RecargoEnDiaComun, reemplazado: LoReemplazado, contexto: ContextoDelArreglo) {
    const mananas = recargo.comunes.filter(({ novedadId }) => reemplazado.mananas.includes(novedadId));
    await this.arreglos.anular(recargo, mananas, contexto);
    const { trabajadorId, fecha } = recargo;
    for (const { clase, conceptoId, cantidad, observaciones } of reemplazado.comunes) {
      const solicitud = { trabajadorId, fecha, clase, conceptoId, cantidad, observaciones };
      await this.arreglos.anotar(solicitud, { precio: null, producido: null }, contexto);
    }
  }

  /** Escrito a mano, sin día común anulado: las horas pasan a día (o medio día) de jornal. */
  private async anotarLasHoras(recargo: RecargoEnDiaComun, contexto: ContextoDelArreglo): Promise<void> {
    const parte = (recargo.horas * DIA_COMPLETO) / recargo.jornada;
    const yaAnotado = diasComunesDe(recargo).reduce((suma, { cantidad }) => suma + aCentavos(cantidad ?? '0'), 0);
    if (parte % MEDIA_PARTE !== 0 || parte + yaAnotado > DIA_COMPLETO) throw sinComoSaberlo(recargo.nombre);
    await this.anotarDia(recargo, { cantidad: deCentavos(parte), contexto });
  }

  /**
   * En el asueto que quedó de medio día solo la tarde conserva el recargo. La mañana es día común; a quien cobra sueldo no
   * se le anota, porque va dentro de él.
   */
  private async partirElMedioAsueto(
    recargo: RecargoEnDiaComun,
    reemplazado: LoReemplazado,
    contexto: ContextoDelArreglo,
  ): Promise<void> {
    const conceptoId = reemplazado.comunes.find(({ clase }) => clase === 'dias')?.conceptoId;
    const mananaId = recargo.conSueldo
      ? null
      : await this.anotarDia(recargo, { cantidad: '0.50', contexto, conceptoId });
    const { trabajadorId, fecha, anotado, horas, jornada } = recargo;
    const solicitud: SolicitudDeNovedad = {
      trabajadorId,
      fecha,
      clase: CLASE_EN_DESCANSO,
      conceptoId: await this.diasComunes.conceptoDeDescanso(),
      cantidad: deCentavos(horasDeLaTarde({ horas, jornada })),
    };
    const reemplaza = { anuladas: reemplazado.idsAnulados, mananaId };
    await this.arreglos.anotar(solicitud, { precio: anotado[0]!.precio ?? null, producido: null, reemplaza }, contexto);
  }

  private async anotarDia(
    recargo: RecargoEnDiaComun,
    datos: { cantidad: string; contexto: ContextoDelArreglo; conceptoId?: string | undefined },
  ): Promise<string> {
    const { trabajadorId, fecha } = recargo;
    const conceptoId =
      datos.conceptoId ?? diasComunesDe(recargo)[0]?.conceptoId ?? (await this.diasComunes.conceptoDeJornal());
    const solicitud = { trabajadorId, fecha, clase: 'dias' as const, conceptoId, cantidad: datos.cantidad };
    return this.arreglos.anotar(solicitud, { precio: null, producido: null }, datos.contexto);
  }
}

const diasComunesDe = ({ comunes }: RecargoEnDiaComun) => comunes.filter(({ clase }) => clase === 'dias');

const horasDeLaTarde = ({ horas, jornada }: Pick<RecargoEnDiaComun, 'horas' | 'jornada'>) => horas - jornada / 2;

interface LoQueHabia {
  anulados: DiaComunAnulado[];
  tipoDePago: TipoDePago | undefined;
}

/**
 * Se revisa antes de anular nada. Lo producido no se cambia por jornal.
 * @throws DiaComunNoSeResuelveAsi
 */
function exigirQueSeSepa(recargo: RecargoEnDiaComun, { anulados, tipoDePago }: LoQueHabia): void {
  const porProduccion = esPorProduccion(recargo, tipoDePago);
  const sinRespuesta =
    recargo.descanso === 'mas_de_medio_dia'
      ? porProduccion || !sePuedePartir(recargo, anulados)
      : porProduccion && anulados.length === 0;
  if (!sinRespuesta) return;
  if (recargo.descanso === 'mas_de_medio_dia' && porProduccion) {
    throw new DiaComunNoSeResuelveAsi(comoAnotarElMedioAsuetoADestajo(recargo.nombre));
  }
  throw sinComoSaberlo(recargo.nombre);
}

const esPorProduccion = (recargo: RecargoEnDiaComun, tipoDePago: TipoDePago | undefined): boolean =>
  tipoDePago === 'destajo' || recargo.anotado.some(({ producido }) => producido);

/**
 * Las unidades no se reparten entre la mañana y la tarde, y a quien cobra sueldo no le puede quedar una tarde de jornada
 * entera, que volvería a señalarse.
 */
function sePuedePartir(recargo: RecargoEnDiaComun, anulados: DiaComunAnulado[]): boolean {
  const tardeImposible = recargo.conSueldo && horasDeLaTarde(recargo) >= recargo.jornada;
  return !tardeImposible && !anulados.some(({ clase }) => clase === 'unidades');
}

const sinComoSaberlo = (nombre: string) =>
  new DiaComunNoSeResuelveAsi(
    `No se sabe qué día común le toca a ${nombre}. ${A_BORRADOR} En «Novedades» anule sus horas y anote lo que ` +
      'trabajó.',
  );
