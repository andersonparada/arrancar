/**
 * Las dos partes de lo retenido en una línea, la que no está en disputa y la liberada, con quién puede pagarlas y por qué
 * no (`docs/modulos/diseno-planilla.md` §43.16 B). La base repite estas reglas al pagar.
 */
import { esEmbargo } from '../datos-de-descuento.js';
import type { LineaRetenida, MedidaDeLaLinea, OrdenDeLaRetencion } from './retencion.js';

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
  pagado: number;
  porPagar: number;
  sinDisputa: Parte;
  liberada: Parte;
  situacion: Situacion | null;
  /** Lo retenido tras el cese o por una orden puesta por error urge desde el primer día. */
  urgente: boolean;
  impedimento: Impedimento | null;
}

export interface ReglasDeSeparacion {
  /** `separacion_al_pagar = 'avisar'` y sin aprobaciones de Bancos: se puede pagar con excepción. */
  conExcepcion: boolean;
}

function situacionDe(linea: LineaRetenida, orden: OrdenDeLaRetencion | undefined): Situacion | null {
  if (orden?.porError) return 'orden_por_error';
  if (linea.trasElCese) return 'tras_el_cese';
  return orden?.entregaOrdenada === 'no_lo_dice' ? 'por_aclarar' : null;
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

function parteLiberada(linea: LineaRetenida, { monto, impedido }: { monto: number; impedido: boolean }): Parte {
  const porQueNo = linea.autorizoLaLiberacion ? ['paga_quien_libero'] : [];
  const puedePagar = monto > 0 && !impedido && porQueNo.length === 0;
  return { monto, puedePagar, porQueNo, conExcepcion: false };
}

export function estadoDeLaLinea(
  linea: LineaRetenida,
  datos: { medida: MedidaDeLaLinea; orden: OrdenDeLaRetencion | undefined; reglas: ReglasDeSeparacion },
): EstadoDeLaLinea {
  const { medida, orden, reglas } = datos;
  const { devuelto, enDisputa } = medida;
  const pagado = linea.pagadoLibre + linea.pagadoLiberado;
  const porPagar = Math.max(0, linea.monto - devuelto - pagado);
  const libre = Math.max(0, Math.min(porPagar, linea.monto - devuelto - enDisputa - linea.pagadoLibre));
  const liberada = Math.max(0, Math.min(porPagar - libre, linea.liberable, enDisputa - linea.pagadoLiberado));
  const situacion = situacionDe(linea, orden);
  const impedimento = impedimentoDe(orden);
  const impedido = impedimento !== null;
  return {
    devuelto,
    enDisputa,
    pagado,
    porPagar,
    sinDisputa: parteSinDisputa(linea, { monto: libre, impedido, reglas }),
    liberada: parteLiberada(linea, { monto: liberada, impedido }),
    situacion,
    urgente: situacion === 'tras_el_cese' || situacion === 'orden_por_error',
    impedimento: impedimento ?? (linea.trasElCese ? 'tras_el_cese' : null),
  };
}
