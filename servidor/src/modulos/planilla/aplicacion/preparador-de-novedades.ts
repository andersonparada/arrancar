import { conMontoDeLaComision, exigirConceptoDeComision } from '../dominio/comision-de-novedad.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CLASE_EN_DESCANSO, type DatosDeNovedad } from '../dominio/datos-de-novedad.js';
import { MontosSinPermiso } from '../dominio/errores-de-puesto.js';
import {
  DiasNoSePagaAUnAsalariado,
  NovedadInvalida,
  SoloComisionSinDias,
  NovedadDeOtroGrupo,
  NovedadFueraDelPeriodo,
  PagoDeUnaPlanillaCerrada,
  TrabajadorSinCondicionEnLaFecha,
} from '../dominio/errores-de-novedad.js';
import { MontoDeVacaciones } from '../dominio/errores-de-vacaciones.js';
import { Novedad } from '../dominio/novedad.js';
import { diasDelPeriodo } from '../dominio/periodos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../dominio/planilla.js';
import {
  exigirConceptoDeLaClase,
  exigirPeriodoDeLaPrestacion,
  horasOrdinariasDelDia,
  type LimitesDeNovedad,
} from '../dominio/reglas-de-novedad.js';
import { horaDeLoProducido } from './valor-de-lo-producido.js';
import type { LoProducido, SolicitudDeNovedad } from './dto/novedad.dto.js';
import type { VistaDeMontos } from './dto/planilla.dto.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { CondicionDeLaFecha, ConsultasDeNovedades, DescansosDeLaPersona } from './puertos/puertos-de-novedades.js';
import { diasQueAdmiteElDescanso, exigirTrabajoEnDescanso } from './revisar-el-descanso.js';

/** Lo ya registrado en el mismo lote, por persona y fecha (centésimas): dos novedades del lote cuentan juntas. */
export type AcumuladoDelLote = Map<string, { dias: number; horas: number; enDescanso: number }>;

/** La planilla contra la que se revisa (si la hay) y quién mira. */
export interface ContextoDeNovedad {
  empresaId: string;
  planilla: Readonly<PropiedadesDePlanilla> | null;
  vista: VistaDeMontos;
  acumulado: AcumuladoDelLote;
  /** La fecha de hoy de la empresa. */
  hoy: () => Promise<string>;
}

const DIAS_SIN_PLANILLA = 31;
const NADA_EN_EL_LOTE = { dias: 0, horas: 0, enDescanso: 0 };

/** Convierte lo que llega de la pantalla en novedades revisadas contra sus topes y contra la planilla (S14). */
export class PreparadorDeNovedades {
  constructor(
    private readonly consultas: ConsultasDeNovedades,
    private readonly cifras: Pick<LectorDeCifras, 'parametro'>,
    private readonly descansos: DescansosDeLaPersona,
  ) {}

  /**
   * @throws MontosSinPermiso si escribe un monto sin ver montos.
   * @throws TrabajadorSinCondicionEnLaFecha, NovedadFueraDelPeriodo o NovedadDeOtroGrupo si no cae donde debe.
   * @throws DiasNoSePagaAUnAsalariado si anota días laborados a una persona con sueldo.
   * @throws ConceptoNoSirveParaLaNovedad o NovedadInvalida si el concepto o la cantidad no sirven.
   */
  async preparar(solicitud: SolicitudDeNovedad, contexto: ContextoDeNovedad): Promise<Novedad> {
    if (solicitud.clase === 'monto' && !contexto.vista.verMontos) throw new MontosSinPermiso();
    const condicion = await this.condicion(solicitud, contexto);
    const datos = conMontoDeLaComision(datosDe(solicitud));
    await this.revisarConcepto(datos, { condicion, contexto });
    if (datos.clase === CLASE_EN_DESCANSO) {
      const enElLote = (contexto.acumulado.get(llaveDelLote(datos))?.enDescanso ?? 0) > 0;
      await exigirTrabajoEnDescanso(this.descansos, datos, { enElLote, hoy: await contexto.hoy() });
    }
    const limites = await this.limites(datos, { condicion, contexto });
    const novedad = Novedad.crear(Identificador.desde(contexto.empresaId), {
      datos,
      limites,
      ubicacion: { localidadId: condicion.localidadId, grupoDePagoId: condicion.grupoDePagoId },
    });
    if (solicitud.producido) await this.ponerLoProducido(novedad, { condicion, pedido: solicitud.producido });
    sumarAlLote(novedad.instantanea(), contexto.acumulado);
    return novedad;
  }

  /** Lo que se produjo en unas horas con recargo les pone su precio (PL-MED). */
  private async ponerLoProducido(
    novedad: Novedad,
    { condicion, pedido }: { condicion: CondicionDeLaFecha; pedido: LoProducido },
  ): Promise<void> {
    const { clase, cantidad } = novedad.instantanea();
    if (clase !== CLASE_EN_DESCANSO) throw new NovedadInvalida('Lo producido va en el trabajo en descanso o asueto.');
    const valor = { ...pedido, condicionId: condicion.condicionId, horas: aCentavos(cantidad ?? '0') };
    const { precio, producido } = await horaDeLoProducido(this.consultas, valor);
    novedad.conPrecioDeLoPagado(precio);
    novedad.deLoProducido(producido);
  }

  private async condicion(solicitud: SolicitudDeNovedad, contexto: ContextoDeNovedad): Promise<CondicionDeLaFecha> {
    const condicion = await this.consultas.condicionDeLaFecha(solicitud.trabajadorId, solicitud.fecha);
    if (!condicion) throw new TrabajadorSinCondicionEnLaFecha();
    const { planilla } = contexto;
    if (planilla && (solicitud.fecha < planilla.desde || solicitud.fecha > planilla.hasta)) {
      throw errorDeFechaFueraDelPeriodo(solicitud, planilla);
    }
    if (planilla && condicion.grupoDePagoId !== planilla.grupoDePagoId) throw new NovedadDeOtroGrupo();
    exigirQueSePaguenLosDias(solicitud.clase, condicion);
    return condicion;
  }

  private async revisarConcepto(
    datos: DatosDeNovedad,
    { condicion, contexto }: { condicion: CondicionDeLaFecha; contexto: ContextoDeNovedad },
  ): Promise<void> {
    if (datos.conceptoId === null) return exigirPeriodoDeLaPrestacion(datos, null);
    const concepto = await this.consultas.concepto(datos.conceptoId);
    if (!concepto) throw new RecursoNoEncontrado('El concepto');
    exigirConceptoDeLaClase(datos.clase, concepto);
    exigirQueNoSeanVacaciones(concepto.naturaleza, { condicion, planilla: contexto.planilla });
    exigirPeriodoDeLaPrestacion(datos, concepto);
    exigirConceptoDeComision(datos, concepto.naturaleza);
  }

  /** Los topes de ese día: el período, la jornada total máxima de la ley y lo ya registrado (en la base y en el lote). */
  private async limites(
    datos: DatosDeNovedad,
    { condicion, contexto }: { condicion: CondicionDeLaFecha; contexto: ContextoDeNovedad },
  ): Promise<LimitesDeNovedad> {
    const registrado = await this.consultas.registradoEn(datos.trabajadorId, datos.fecha);
    const delLote = contexto.acumulado.get(llaveDelLote(datos)) ?? NADA_EN_EL_LOTE;
    const maxima = await this.cifras.parametro('jornada_total_max_horas', datos.fecha);
    const horasEnDescanso = registrado.horasEnDescanso + delLote.enDescanso;
    const conRecargo = datos.clase === CLASE_EN_DESCANSO || horasEnDescanso > 0;
    return {
      diasDelPeriodo: contexto.planilla ? diasDelPeriodo(contexto.planilla) : DIAS_SIN_PLANILLA,
      jornadaTotalMaxima: aCentavos(maxima.valor),
      horasOrdinarias: horasOrdinariasDelDia(condicion.jornada, condicion.horasSemanales),
      diasRegistrados: registrado.dias + delLote.dias,
      horasRegistradas: registrado.horas + delLote.horas,
      horasEnDescanso,
      diasQueAdmiteElDescanso: conRecargo ? await diasQueAdmiteElDescanso(this.descansos, datos) : 0,
    };
  }
}

/** Un monto con fecha anterior a la planilla se explica con el camino a seguir; el resto, con el mensaje general. */
function errorDeFechaFueraDelPeriodo(solicitud: SolicitudDeNovedad, planilla: Readonly<PropiedadesDePlanilla>) {
  return solicitud.clase === 'monto' && solicitud.fecha < planilla.desde
    ? new PagoDeUnaPlanillaCerrada()
    : new NovedadFueraDelPeriodo();
}

/**
 * Las vacaciones no se venden con la relación vigente ni se pagan sin sus días (CT art. 133): el monto suelto de gozadas
 * solo entra con la relación terminada, y el de compensadas, en un finiquito.
 * @throws MontoDeVacaciones
 */
function exigirQueNoSeanVacaciones(
  naturaleza: string | undefined,
  { condicion, planilla }: { condicion: CondicionDeLaFecha; planilla: ContextoDeNovedad['planilla'] },
): void {
  const vendeGozadas = naturaleza === 'vacaciones_gozadas' && condicion.relacionTerminada !== true;
  const compensaFuera = naturaleza === 'vacaciones_compensadas' && planilla?.tipo !== 'finiquito';
  if (vendeGozadas || compensaFuera) throw new MontoDeVacaciones();
}

/**
 * Los días laborados son de quien cobra por día: a quien tiene sueldo ya se le pagan por el período. Quien cobra solo
 * comisión no lleva días ni unidades: si además trabaja por jornal o tarea, su pago es mixto (PL-COM).
 */
function exigirQueSePaguenLosDias(clase: DatosDeNovedad['clase'], condicion: CondicionDeLaFecha): void {
  if (clase === 'dias' && condicion.tipoDePago === 'sueldo') throw new DiasNoSePagaAUnAsalariado();
  if ((clase === 'dias' || clase === 'unidades') && condicion.tipoDePago === 'comision') {
    throw new SoloComisionSinDias();
  }
}

const llaveDelLote = ({ trabajadorId, fecha }: Pick<DatosDeNovedad, 'trabajadorId' | 'fecha'>) =>
  `${trabajadorId}|${fecha}`;

/** Lo que llega de la pantalla, con lo que falta en `null`. */
function datosDe(solicitud: SolicitudDeNovedad): DatosDeNovedad {
  return {
    trabajadorId: solicitud.trabajadorId,
    fecha: solicitud.fecha,
    clase: solicitud.clase,
    motivoDeAusencia: solicitud.motivoDeAusencia ?? null,
    conceptoId: solicitud.conceptoId ?? null,
    cantidad: solicitud.cantidad ?? null,
    monto: solicitud.monto ?? null,
    observaciones: solicitud.observaciones ?? null,
    periodoDePrestacion: solicitud.periodoDePrestacion ?? null,
    ...(solicitud.comision ? { comision: solicitud.comision } : {}),
  };
}

/** Suma lo que la novedad aporta a los días y a las horas de su persona y fecha en el lote. */
function sumarAlLote(novedad: DatosDeNovedad, acumulado: AcumuladoDelLote): void {
  if (novedad.clase !== 'dias' && novedad.clase !== 'horas' && novedad.clase !== CLASE_EN_DESCANSO) return;
  const llave = llaveDelLote(novedad);
  const actual = acumulado.get(llave) ?? NADA_EN_EL_LOTE;
  const cantidad = aCentavos(novedad.cantidad ?? '0');
  const campo = novedad.clase === 'dias' ? 'dias' : novedad.clase === 'horas' ? 'horas' : 'enDescanso';
  acumulado.set(llave, { ...actual, [campo]: actual[campo] + cantidad });
}
