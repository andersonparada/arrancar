/**
 * Las dos partes de lo retenido en una línea, la que no está en disputa y la liberada, con quién puede pagarlas y por qué
 * no (`docs/modulos/diseno-planilla.md` §43.16 B). La base repite estas reglas al pagar.
 */
import { esEmbargo } from '../datos-de-descuento.js';
import type { LineaRetenida, MedidaDeLaLinea, OrdenDeLaRetencion, PorPagarDeUnaLiberacion } from './retencion.js';

export type Situacion = 'por_aclarar' | 'tras_el_cese' | 'orden_por_error';

export type Impedimento =
  'orden_por_completar' | 'entrega_sin_decir' | 'orden_por_error' | 'tras_el_cese' | 'destino_no_deja_pagar';

export interface Parte {
  monto: number;
  puedePagar: boolean;
  /** Lo que quien pregunta ya había hecho sobre este dinero y le impide pagarlo sin excepción. */
  porQueNo: string[];
  /** Puede pagar, pero solo anotando la excepción a la separación de funciones. */
  conExcepcion: boolean;
}

export interface EstadoDeLaLinea {
  devuelto: number;
  enDisputa: number;
  /**
   * Lo que sigue sin poder salir: lo pendiente menos lo libre y lo liberado. `enDisputa` no sirve para decirlo, porque
   * incluye lo que ya salió con una liberación y lo autorizado que todavía no se paga.
   */
  frenado: number;
  pagado: number;
  porPagar: number;
  sinDisputa: Parte;
  liberada: Parte;
  /** De qué autorizaciones sale la parte liberada. */
  porLiberacion: { autorizacionId: string; monto: number }[];
  /** Hay una liberación que no se paga en parte: lo que hoy suelta su resolución; si no, nulo. */
  seLiberaHoy: number | null;
  situacion: Situacion | null;
  /** Lo retenido tras el cese o por una orden puesta por error urge desde el primer día, mientras no se pida devolverlo. */
  urgente: boolean;
  impedimento: Impedimento | null;
}

export interface ReglasDeSeparacion {
  /** `separacion_al_pagar = 'avisar'` y sin aprobaciones de Bancos: se puede pagar con excepción. */
  conExcepcion: boolean;
}

export interface DatosDelEstado {
  medida: MedidaDeLaLinea;
  orden: OrdenDeLaRetencion | undefined;
  reglas: ReglasDeSeparacion;
  /** Lo que de cada liberación se puede entregar hoy. */
  liberado: readonly PorPagarDeUnaLiberacion[];
  seLiberaHoy?: number | null | undefined;
}

function situacionDe(linea: LineaRetenida, orden: OrdenDeLaRetencion | undefined): Situacion | null {
  if (orden?.porError) return 'orden_por_error';
  if (linea.trasElCese) return 'tras_el_cese';
  // Falta que el juzgado aclare a quién se entrega, o qué se hace con lo retenido al levantar.
  return [orden?.entregaOrdenada, orden?.destino].includes('no_lo_dice') ? 'por_aclarar' : null;
}

const destinoNoDejaPagar = ({ destino, entregaOrdenada }: OrdenDeLaRetencion): boolean =>
  destino === 'devolver_al_trabajador' ||
  destino === 'no_lo_dice' ||
  (destino === 'entregar_al_juzgado' && entregaOrdenada !== 'al_juzgado');

/** Lo que impide pagar cualquier parte, sea quien sea; lo posterior al cese solo se paga liberado. */
function impedimentoDe(orden: OrdenDeLaRetencion | undefined): Impedimento | null {
  if (orden === undefined) return null;
  if (orden.porError) return 'orden_por_error';
  if (orden.porCompletar) return 'orden_por_completar';
  if (orden.entregaOrdenada === 'no_lo_dice') return 'entrega_sin_decir';
  return destinoNoDejaPagar(orden) ? 'destino_no_deja_pagar' : null;
}

/** Quien autorizó el cambio del receptor no paga; las demás coincidencias piden excepción. */
function parteSinDisputa(
  linea: LineaRetenida,
  { monto, impedido, reglas }: { monto: number; impedido: boolean; reglas: ReglasDeSeparacion },
): Parte {
  const porQueNo = esEmbargo(linea.clase) ? linea.coincidencias : [];
  const permitida = porQueNo.length === 0 || (reglas.conExcepcion && !porQueNo.includes('autorizo_el_cambio'));
  const puedePagar = monto > 0 && !impedido && permitida;
  return { monto, puedePagar, porQueNo, conExcepcion: puedePagar && porQueNo.length > 0 };
}

/** El tope se llena con las liberaciones en el orden en que se autorizaron. */
function repartirEntre(liberaciones: readonly PorPagarDeUnaLiberacion[], tope: number) {
  let queda = tope;
  return liberaciones.flatMap(({ autorizacionId, monto }) => {
    const suyo = Math.min(monto, queda);
    queda -= suyo;
    return suyo > 0 ? [{ autorizacionId, monto: suyo }] : [];
  });
}

/** Cada liberación se revisa por separado: quien autorizó una puede pagar las que autorizaron otros. */
function parteLiberada(
  liberado: readonly PorPagarDeUnaLiberacion[],
  { tope, impedido }: { tope: number; impedido: boolean },
) {
  const ajenas = liberado.filter(({ propia }) => !propia);
  const porLiberacion = repartirEntre(ajenas.length > 0 ? ajenas : liberado, Math.max(0, tope));
  const monto = porLiberacion.reduce((suma, parte) => suma + parte.monto, 0);
  const porQueNo = liberado.length > 0 && ajenas.length === 0 ? ['paga_quien_libero'] : [];
  const puedePagar = monto > 0 && !impedido && porQueNo.length === 0;
  return { parte: { monto, puedePagar, porQueNo, conExcepcion: false }, porLiberacion };
}

function cifrasDe(linea: LineaRetenida, { devuelto, enDisputa }: MedidaDeLaLinea) {
  const pagado = linea.pagadoLibre + linea.pagadoLiberado;
  const porPagar = Math.max(0, linea.monto - devuelto - pagado);
  // En un embargo la disputa ya cuenta lo devuelto; en lo demás se resta aquí.
  const yaContado = esEmbargo(linea.clase) ? 0 : devuelto;
  const libre = Math.max(0, Math.min(porPagar, linea.monto - yaContado - enDisputa - linea.pagadoLibre));
  return { pagado, porPagar, libre };
}

export function estadoDeLaLinea(linea: LineaRetenida, datos: DatosDelEstado): EstadoDeLaLinea {
  const { medida, orden, reglas, liberado } = datos;
  const { devuelto, enDisputa } = medida;
  const { pagado, porPagar, libre } = cifrasDe(linea, medida);
  const situacion = situacionDe(linea, orden);
  const impedimento = impedimentoDe(orden);
  const impedido = impedimento !== null;
  const fuera = linea.pagadoLiberado + (esEmbargo(linea.clase) ? devuelto : 0);
  const tope = Math.min(porPagar - libre, enDisputa - fuera);
  const { parte: liberada, porLiberacion } = parteLiberada(liberado, { tope, impedido });
  return {
    devuelto,
    enDisputa,
    frenado: Math.max(0, porPagar - libre - liberada.monto),
    pagado,
    porPagar,
    sinDisputa: parteSinDisputa(linea, { monto: libre, impedido, reglas }),
    liberada,
    porLiberacion,
    seLiberaHoy: datos.seLiberaHoy ?? null,
    situacion,
    urgente: devuelto === 0 && (situacion === 'tras_el_cese' || situacion === 'orden_por_error'),
    impedimento: impedimento ?? (linea.trasElCese ? 'tras_el_cese' : null),
  };
}
