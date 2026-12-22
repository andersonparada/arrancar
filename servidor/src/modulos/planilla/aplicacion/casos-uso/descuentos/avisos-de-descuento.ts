import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AumentoDeDeudaSinConstancia, ValesDelPeriodoApagados } from '../../../dominio/errores-de-descuento.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { sumarDias } from '../../../dominio/periodos-de-planilla.js';
import type { DescuentoDto, SolicitudDeDescuento } from '../../dto/descuento.dto.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';

/** Lo que sube el monto total de una deuda con el patrono, en centavos; 0 si no sube (un anticipo nunca sube). */
export function aumentoDeLaDeuda(antes: DescuentoDto, solicitud: SolicitudDeDescuento): number {
  if (antes.clase !== 'deuda_con_el_patrono') return 0;
  return Math.max(0, aCentavos(solicitud.montoTotal ?? '0') - aCentavos(antes.montoTotal ?? '0'));
}

/** ¿La solicitud trae otro documento que el que ya respaldaba la deuda? */
const traeConstanciaNueva = (antes: DescuentoDto, solicitud: SolicitudDeDescuento): boolean =>
  (solicitud.constanciaNumero ?? null) !== antes.constanciaNumero ||
  (solicitud.constanciaFecha ?? null) !== antes.constanciaFecha;

/**
 * Subir el monto de una deuda con el patrono (§37.5 e): con `exigir_constancia` pide el documento del aumento, que
 * reemplaza al del descuento (el anterior queda en la auditoría `corregir`); con `avisar`, solo el aviso.
 * @throws AumentoDeDeudaSinConstancia
 */
export async function revisarAumentoDeDeuda(
  politicas: Pick<PoliticasDeAnticipos, 'aumentoDeDeuda'>,
  datos: { operador: Operador; antes: DescuentoDto; solicitud: SolicitudDeDescuento },
): Promise<AvisoDePago[]> {
  const { operador, antes, solicitud } = datos;
  if (aumentoDeLaDeuda(antes, solicitud) === 0) return [];
  const exige = (await politicas.aumentoDeDeuda(operador)) === 'exigir_constancia';
  if (exige && !traeConstanciaNueva(antes, solicitud)) throw new AumentoDeDeudaSinConstancia();
  return [
    { codigo: 'aumento_de_deuda', detalle: 'Subió lo que debe el trabajador: guarde el documento que lo respalda.' },
  ];
}

/** Avisa si el descuento empieza a cobrarse más tarde que `planilla.descuentos.dias_aviso_inicio_lejano`. */
export async function avisoDeInicioLejano(
  dependencias: { politicas: Pick<PoliticasDeAnticipos, 'diasDeInicioLejano'>; reloj: Reloj },
  operador: Operador,
  fechaDeInicio: string,
): Promise<AvisoDePago[]> {
  const dias = await dependencias.politicas.diasDeInicioLejano(operador);
  if (fechaDeInicio <= sumarDias(await dependencias.reloj.hoy(operador), dias)) return [];
  return [
    {
      codigo: 'inicio_de_cobro_lejano',
      detalle: `El descuento empieza a cobrarse el ${fechaDeInicio}, dentro de más de ${dias} días.`,
    },
  ];
}

/** Un vale del período solo se acepta con su configuración activada. @throws ValesDelPeriodoApagados */
export async function exigirValesActivados(
  politicas: Pick<PoliticasDeAnticipos, 'valesDelPeriodo'>,
  operador: Operador,
  esVale: boolean,
): Promise<void> {
  if (esVale && !(await politicas.valesDelPeriodo(operador))) throw new ValesDelPeriodoApagados();
}
