import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';
import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import { DEFINICIONES_DE_ROLES } from '../roles-de-enlace.js';

/** El botón de «Hechos sin partida»; los motivos que piden volver a procesar lo nombran igual. */
const VOLVER_A_PROCESAR = 'pulse «Volver a procesar» en «Hechos sin partida»';

/** Qué falta enlazar, con nombres: nunca el identificador del registro de la llave. */
function enlaceQueFalta(rol: RolDeCuenta, llave: string | null, nombreDeLlave?: string): string {
  const { nombre, nombreDeLlave: clase } = DEFINICIONES_DE_ROLES[rol];
  const base = `Falta enlazar una cuenta contable al rol «${nombre}»`;
  if (!llave || !clase) return `${base}.`;
  if (!nombreDeLlave) return `${base}, que se elige por ${clase.toLowerCase()}.`;
  // «rol «Concepto bancario» para «X» (concepto bancario)» diría dos veces lo mismo.
  const aclaracion = clase.toLowerCase() === nombre.toLowerCase() ? '' : ` (${clase.toLowerCase()})`;
  return `${base} para «${nombreDeLlave}»${aclaracion}.`;
}

/** Una línea de la partida usa un rol que la empresa no ha enlazado a una cuenta. El hecho queda con error visible. */
export class FaltaEnlace extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_enlace';

  readonly rol: RolDeCuenta;

  readonly llave: string | null;

  constructor(rol: RolDeCuenta, llave: string | null, nombreDeLlave?: string) {
    super(`${enlaceQueFalta(rol, llave, nombreDeLlave)} Elíjala en «Enlaces contables» y ${VOLVER_A_PROCESAR}.`, {
      rol,
      llave,
    });
    this.rol = rol;
    this.llave = llave;
  }
}

/** Contabilidad no sabe leer esa versión del evento. */
export class VersionNoSoportada extends ReglaDeNegocioInfringida {
  readonly codigo = 'version_no_soportada';

  constructor(nombre: string, version: number) {
    super(`Contabilidad no sabe leer la versión ${version} del evento ${nombre}.`, { nombre, version });
  }
}

/** Al evento le falta un dato que la regla necesita para armar la partida. */
export class HechoIncompleto extends ReglaDeNegocioInfringida {
  readonly codigo = 'hecho_incompleto';

  constructor(nombre: string, dato: string) {
    super(`El evento ${nombre} no trae «${dato}», necesario para contabilizarlo.`, { nombre, dato });
  }
}

/**
 * Una baja llegó antes de que se contabilizara su alta (sin hecho, pendiente o con error): deshacer ahora no deshace nada
 * y el reproceso contabilizaría después un documento ya dado de baja. Queda con error y se reprocesa tras el alta.
 */
export class AltaPorContabilizar extends ReglaDeNegocioInfringida {
  readonly codigo = 'alta_por_contabilizar';

  constructor(nombre: string) {
    super(
      `El evento ${nombre} cancela un documento cuyo alta aún no se contabiliza; cuando el alta esté, ${VOLVER_A_PROCESAR}.`,
      { nombre },
    );
  }
}

/** Lo que espera al cambio pendiente sin ser otro cambio de concepto: el costo asignado u otro hecho que salió de él. */
export interface EsperaDelOrigen {
  esCosto: boolean;
  /** Cuándo llegó el cambio que lo frena (`AAAA-MM-DD`): con esa fecha se le halla en «Hechos sin partida». */
  fecha: string;
}

const DESPUES_DE_CORREGIR = `Después ${VOLVER_A_PROCESAR}.`;

const CAMBIO_EN_ESPERA =
  'Este movimiento tiene una corrección o un cambio de concepto anterior sin contabilizar. Corrija lo que le falta ' +
  `y ${VOLVER_A_PROCESAR}: entran en el orden en que se hicieron.`;

function loQueEspera({ esCosto, fecha }: EsperaDelOrigen): string {
  const [anio, mes, dia] = fecha.split('-');
  const este = esCosto ? 'Este costo' : 'Este hecho';
  return (
    `${este} espera a que se contabilice un cambio anterior (corrección o cambio de concepto) del movimiento bancario ` +
    `del que salió, del ${dia}/${mes}/${anio}. Corrija primero ese hecho, que también está en «Hechos sin partida»; ` +
    `${este.toLowerCase()} no necesita cambios. ${DESPUES_DE_CORREGIR}`
  );
}

/**
 * Un cambio de concepto llegó mientras otro anterior, o una corrección del mismo movimiento, sigue sin contabilizar
 * (CT-ORI-n): contabilizarlo antes dejaría saldos en conceptos por los que el movimiento ya no pasa. Se reprocesan en el
 * orden en que llegaron. Con `espera`, el que aguarda es lo que salió del movimiento.
 */
export class ReclasificacionAnteriorPorContabilizar extends ReglaDeNegocioInfringida {
  readonly codigo = 'reclasificacion_anterior_por_contabilizar';

  constructor(espera?: EsperaDelOrigen) {
    super(espera ? loQueEspera(espera) : CAMBIO_EN_ESPERA);
  }
}

/** La liquidación de un retiro con faltante necesita saber si es pérdida o cuenta por cobrar al custodio (CT-0d). */
export class DestinoDelFaltanteDesconocido extends ReglaDeNegocioInfringida {
  readonly codigo = 'destino_del_faltante_desconocido';

  constructor() {
    super('El retiro se liquidó con faltante y el evento no dice si es pérdida o cuenta por cobrar al custodio.');
  }
}

export const CODIGO_DE_LO_NO_LIQUIDADO_SIN_REGLA = 'destino_de_lo_no_liquidado_sin_regla';

/**
 * Lo que un anticipo dejó sin liquidar va a «renta del trabajo» (sueldo gravado, con el ISR en la planilla): no hay un rol
 * de cuenta para ese sueldo mientras no exista Planilla. El hecho queda con error y el contador lo asienta a mano.
 */
export class DestinoDeLoNoLiquidadoSinRegla extends ReglaDeNegocioInfringida {
  readonly codigo = CODIGO_DE_LO_NO_LIQUIDADO_SIN_REGLA;

  constructor(destino: string) {
    super(
      // El contador lo lee en pantalla: sin la clave interna.
      `Lo no liquidado con destino «${destino.replaceAll('_', ' ')}» no tiene regla contable todavía: ` +
        'asiéntelo con una partida manual.',
      {
        destino,
      },
    );
  }
}

/**
 * Una nota de débito de un concepto que admite factura (comisión del banco) quedó sin ligar a su factura mientras la
 * empresa contabiliza esas comisiones por el Libro de compras (CT-P15): contabilizarla duplicaría el gasto y el IVA.
 */
export class ComisionConFactura extends ReglaDeNegocioInfringida {
  readonly codigo = 'comision_con_factura';

  constructor(movimientoId: string) {
    super(
      'La nota de débito es de un concepto que admite factura y no está ligada a ella: registre la factura en el Libro de compras y ligue la nota, o cambie cómo se contabilizan las comisiones.',
      { movimientoId },
    );
  }
}

/**
 * Lo que se condona de un anticipo de salario es remuneración afecta al IGSS y al ISR, o un gasto que no se deduce, según
 * lo que el contador decida (variable `planilla.anticipos.tratamiento_de_condonacion`, PL-8c). Mientras tanto el hecho
 * queda con error visible: no se ignora ni se contabiliza, y la cuenta por cobrar del trabajador no se mueve. El monto no
 * viaja aquí: lo ve quien tenga `planilla.montos.ver`, en Planilla.
 */
export class CondonacionDeAnticipoPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'condonacion_de_anticipo_pendiente';

  constructor(datos: { terceroId: string; fecha: string; porDanos?: boolean }) {
    const { terceroId, fecha, porDanos = false } = datos;
    const sugerencia = porDanos
      ? ' Daños: Debe recuperación de daños (mismo ejercicio) o gasto no deducible (ejercicio anterior) / Haber préstamos y deudas de empleados.'
      : '';
    super(
      `Condonación de anticipo pendiente de tratamiento: trabajador (tercero ${terceroId}), fecha ${fecha}.${sugerencia}`,
      { terceroId, fecha },
    );
  }
}

/**
 * Una partida cuyo Haber depende de la partida de otro documento (el costo asignado a un ciclo, de la compra o del
 * movimiento que lo originó) y ese documento aún no se contabiliza, está pendiente o falló. Queda con error y se
 * reprocesa cuando el origen quede contabilizado o recogido por la apertura.
 */
export class OrigenPorContabilizar extends ReglaDeNegocioInfringida {
  readonly codigo = 'origen_por_contabilizar';

  constructor(nombre: string) {
    super(
      `El evento ${nombre} espera a que su documento de origen se contabilice; cuando lo esté, ${VOLVER_A_PROCESAR}.`,
      { nombre },
    );
  }
}

/** La renta en especie sin arrendador dejaría un pasivo sin tercero, que no se puede conciliar. */
export class RentaSinArrendador extends ReglaDeNegocioInfringida {
  readonly codigo = 'renta_sin_arrendador';

  constructor(nombre: string) {
    super(`El evento ${nombre} no dice quién es el arrendador: la renta por pagar no puede quedar sin tercero.`, {
      nombre,
    });
  }
}

/** Salió mercadería por orden de un módulo, sin concepto de gasto y sin que ese módulo la asiente por su cuenta. */
export class SalidaSinReglaDelModulo extends ReglaDeNegocioInfringida {
  readonly codigo = 'salida_sin_regla_del_modulo';

  constructor(modulo: string) {
    super(
      `La salida que ordenó el módulo «${modulo}» no tiene concepto de gasto ni regla contable: asiéntela con una partida manual.`,
      { modulo },
    );
  }
}

/**
 * Llegó la cancelación de un documento (o de un mes de depreciación) con un costo de Cultivos todavía vigente: deshacer su
 * partida dejaría el costo sin origen y un gasto negativo. Queda con error, sin deshacer nada (CT-ORI).
 */
export class OrigenConCostoAsignado extends ReglaDeNegocioInfringida {
  readonly codigo = 'origen_con_costo_asignado';

  constructor(nombre: string) {
    super(
      `El evento ${nombre} cancela un documento con un costo asignado a un cultivo, o un mes con cargos por depreciación, todavía vigentes. Anule primero la asignación o el cargo en Cultivos y ${VOLVER_A_PROCESAR}.`,
      { nombre },
    );
  }
}

export const CODIGO_DE_ANTICIPO_DE_APERTURA = 'anticipo_anterior_al_inicio_por_revisar';

/**
 * Se anuló por error un anticipo que no salió y que recogió la apertura: la cuenta contraria depende de cómo se armó la
 * caja, así que la decide el contador (§37.25, 5) y lo marca resuelto.
 */
export class AnticipoDeAperturaPorRevisar extends ReglaDeNegocioInfringida {
  readonly codigo = CODIGO_DE_ANTICIPO_DE_APERTURA;

  constructor({ nombre, terceroId }: { nombre: string | undefined; terceroId: string }) {
    const deQuien = nombre ?? `tercero ${terceroId}`;
    super(
      `El anticipo de ${deQuien} es anterior al inicio de la contabilidad. ` +
        'Revise si la caja de la apertura ya estaba rebajada.',
      { terceroId },
    );
  }
}

/** Solo se marca resuelto a mano el pendiente que no tiene otra forma de resolverse. */
export class HechoNoSeResuelveAMano extends ReglaDeNegocioInfringida {
  readonly codigo = 'hecho_no_se_resuelve_a_mano';

  constructor() {
    super(`Ese hecho no se marca resuelto a mano: corrija su causa y ${VOLVER_A_PROCESAR}.`);
  }
}

/** Una salida de la puente va a gasto y nadie ha dicho a cuál (CT-ORI-g). */
export class ConceptoDeGastoPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'concepto_de_gasto_pendiente';

  constructor() {
    super('Falta decir a qué gasto va. Complételo en Activos fijos, «Por capitalizar».');
  }
}

export const CODIGO_DE_LO_RECOGIDO_POR_REVISAR = 'anulacion_de_lo_recogido_por_revisar';

/**
 * Se anuló o corrigió algo que ya estaba en la apertura y no hay regla que arme la partida que lo quita (CT-ORI-h): la
 * hace el contador y lo marca resuelto.
 */
export class AnulacionDeLoRecogidoPorRevisar extends ReglaDeNegocioInfringida {
  readonly codigo = CODIGO_DE_LO_RECOGIDO_POR_REVISAR;

  constructor(datos: { corregido: boolean; que: string; fecha: string; monto: string | null }) {
    const [anio, mes, dia] = datos.fecha.split('-');
    const monto = datos.monto ? `, por Q${datos.monto}` : '';
    super(
      `Se ${datos.corregido ? 'corrigió' : 'anuló'} «${datos.que}» del ${dia}/${mes}/${anio}${monto}, que ya estaba en ` +
        'la apertura. Pida al contador una partida que lo corrija y después márquelo como resuelto.',
    );
  }
}

/** La partida es anterior a guardar el rol de cada línea: no se sabe cuál es la que hay que cambiar (CT-ORI-m, H2). */
export class PartidaSinRol extends ReglaDeNegocioInfringida {
  readonly codigo = 'partida_sin_rol';

  constructor(lineaBuscada = 'el IVA') {
    super(
      `La partida original es anterior a este cambio y no dice cuál línea es ${lineaBuscada}. Haga la reversa con ` +
        'una partida manual, con su contador.',
    );
  }
}

/** Contabilidad conoce el movimiento pero todavía no sabe su partida: queda a la vista y se resuelve con la del contador. */
export const CODIGO_SIN_REGLA = 'sin_regla_contable';

/** El cobro liga una nota de Bancos: hace falta la partida de la nota para saber qué cuenta descargar. */
export class NotaDelCobroPorContabilizar extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_del_cobro_por_contabilizar';

  constructor() {
    super(
      'La nota de Bancos de este cobro no está en la contabilidad con una sola cuenta de abono; contabilícela primero y vuelva a procesar.',
    );
  }
}
