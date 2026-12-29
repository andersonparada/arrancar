import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { recargoQueToca } from '../../../dominio/asueto-a-destajo.js';
import { DiaComunNoSeResuelveAsi, loProducido } from '../../../dominio/dias-comunes-en-descanso.js';
import type { LectorDeCifras } from '../../lector-de-cifras.js';
import { quetzales } from '../../impresion/escritura-de-la-cuenta.js';
import { MinimosPorFecha } from '../../minimos-por-fecha.js';
import type { PendienteDeDestajo } from '../../pendientes-de-destajo.js';
import type { ConsultasDeDiasComunes } from '../../puertos/puertos-de-dias-comunes.js';
import type { ArreglosDeDiaComun, ContextoDelArreglo } from './arreglos-de-dia-comun.js';

/** Lo que se dice de un monto de salario extraordinario en la fecha de un medio asueto. */
export interface RespuestaDelMonto {
  esElRecargo: boolean;
  /** Con «sí»: las unidades y las horas de la tarde. */
  cantidad?: string | undefined;
  horas?: string | null | undefined;
}

type Cifras = Pick<LectorDeCifras, 'parametro' | 'salarioMinimo' | 'circunscripcionDe'>;

/** En jornada parcial, la hora mínima es la de la jornada de ocho horas, en centésimas. */
const JORNADA_DE_LA_HORA_MINIMA_EN_PARCIAL = 800;
const UNA_HORA = 100;

/**
 * «¿Este monto es el recargo de la tarde?» (PL-MED). La respuesta queda en el monto: otro monto vuelve a preguntar. Con «sí»
 * el monto tiene que alcanzar el recargo de las unidades de la tarde; con «no» sigue la pregunta de siempre.
 */
export class RespuestaSobreElMonto {
  constructor(
    private readonly arreglos: Pick<ArreglosDeDiaComun, 'corregir'>,
    private readonly diasComunes: Pick<ConsultasDeDiasComunes, 'referenciaDelMinimo'>,
    private readonly cifras: Cifras,
  ) {}

  /** @throws DiaComunNoSeResuelveAsi si el monto no alcanza o falta decir cuánto fue de la tarde. */
  async ejecutar(dia: PendienteDeDestajo, respuesta: RespuestaDelMonto, contexto: ContextoDelArreglo): Promise<void> {
    if (respuesta.esElRecargo) await this.exigirQueAlcance(dia, respuesta);
    await this.arreglos.corregir(dia.montosSinResponder, contexto, (novedad) =>
      novedad.responderSiEsElRecargoDeLaTarde(respuesta.esElRecargo),
    );
  }

  private async exigirQueAlcance(dia: PendienteDeDestajo, respuesta: RespuestaDelMonto): Promise<void> {
    const tarde = exigirLaTarde(dia, respuesta);
    const porcentaje = (await this.cifras.parametro('recargo_hora_extra_pct', dia.fecha)).valor;
    const toca = recargoQueToca({ ...tarde, horaMinima: await this.horaMinima(dia), porcentaje });
    const monto = dia.montosSinResponder.reduce((suma, m) => suma + aCentavos(m.monto ?? '0'), 0);
    if (monto >= toca) return;
    throw new DiaComunNoSeResuelveAsi(
      `El monto de ${quetzales(monto)} de ${dia.nombre} no alcanza el recargo de la tarde, que es de ${quetzales(toca)}: ` +
        `faltan ${quetzales(toca - monto)}. En «Novedades» anule ese monto y anótelo completo, o responda que no es el ` +
        'recargo.',
    );
  }

  /** La hora mínima de la fecha, en centavos; 0 si no se sabe (el cálculo tampoco la aplica). */
  private async horaMinima({ trabajadorId, fecha, jornada }: PendienteDeDestajo): Promise<number> {
    const referencia = await this.diasComunes.referenciaDelMinimo(trabajadorId, fecha);
    if (!referencia) return 0;
    const { actividad, departamento } = referencia;
    const minimo = await new MinimosPorFecha(this.cifras).de({ actividad, departamento, fecha });
    if (!minimo) return 0;
    const horas = referencia.jornada === 'parcial' ? JORNADA_DE_LA_HORA_MINIMA_EN_PARCIAL : jornada;
    return (minimo.diario * UNA_HORA) / horas;
  }
}

/** Lo que las unidades de la tarde ya pagan y las horas en que se hicieron. @throws DiaComunNoSeResuelveAsi */
function exigirLaTarde(dia: PendienteDeDestajo, { cantidad, horas }: RespuestaDelMonto) {
  exigirSinHorasConRecargo(dia);
  const total = totalDeUnConcepto(dia);
  const deLaTarde = aCentavos(cantidad ?? '0');
  const centesimas = aCentavos(horas ?? '0');
  if (deLaTarde <= 0 || deLaTarde > total || centesimas <= 0) {
    throw new DiaComunNoSeResuelveAsi(
      `Diga cuántas unidades (de un solo concepto, sin pasar de las del día) y en cuántas horas hizo ${dia.nombre} en la tarde.`,
    );
  }
  return { pagado: Math.round((pagadoPorElDia(dia) * deLaTarde) / total), horas: centesimas };
}

function exigirSinHorasConRecargo({ nombre, conRecargo }: PendienteDeDestajo): void {
  if (conRecargo.length === 0) return;
  throw new DiaComunNoSeResuelveAsi(
    `${nombre} ya tiene ese día horas con recargo que pagan la tarde: anule el monto en «Novedades» o responda que no es ` +
      'el recargo.',
  );
}

/** Las unidades del día, en centésimas; 0 si son de varios conceptos. */
function totalDeUnConcepto({ anotado }: PendienteDeDestajo): number {
  const producido = loProducido(anotado);
  const conceptos = new Set(anotado.map(({ conceptoId }) => conceptoId));
  return producido && conceptos.size === 1 ? aCentavos(producido.cantidad) : 0;
}

/** @throws DiaComunNoSeResuelveAsi si todavía no está en un recibo. */
function pagadoPorElDia({ anotado, nombre }: PendienteDeDestajo): number {
  const pagado = anotado.reduce((suma, novedad) => suma + aCentavos(novedad.pagado), 0);
  if (pagado > 0) return pagado;
  throw new DiaComunNoSeResuelveAsi(`Calcule la planilla que paga ese día antes de resolver el de ${nombre}.`);
}
