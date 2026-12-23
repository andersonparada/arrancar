import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  CausaDeAnulacionObligatoria,
  MENSAJE_DE_ANTICIPO_YA_PAGADO,
  MENSAJE_DE_DEUDA_YA_DESCONTADA,
  RegistroPorErrorConMovimientos,
  RegistroPorErrorSoloEnDeudas,
} from '../../../dominio/errores-de-anulacion-por-error.js';
import { QuienRegistroOPagoNoCondona } from '../../../dominio/errores-de-descuento.js';
import { participoEnElDescuento } from '../../../dominio/separacion-de-funciones.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { RepositorioDeCondonaciones } from '../../puertos/puertos-de-condonaciones.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import { CondonarSinPermiso } from './errores-de-anticipos.js';

/** Por qué se anula una deuda con el patrono: se registró mal o se le perdona al trabajador. No hay valor propuesto. */
export const CAUSAS_DE_ANULACION = ['registro_por_error', 'condonacion'] as const;
export type CausaDeAnulacion = (typeof CAUSAS_DE_ANULACION)[number];

/** Un anticipo entregado sin Bancos ni retiro también se puede haber registrado mal; uno por pagar se anula como siempre. */
function anticipoPorError(antes: DescuentoDto): boolean {
  if (antes.estado === 'por_pagar') return false;
  if (antes.movimientoId !== null || antes.formaDePago === 'efectivo_de_retiro')
    throw new RegistroPorErrorSoloEnDeudas();
  return true;
}

/**
 * ¿Se anula por error de registro? En una deuda con el patrono hay que decirlo; en un anticipo es opcional y las demás
 * clases no lo ofrecen.
 * @throws CausaDeAnulacionObligatoria o RegistroPorErrorSoloEnDeudas
 */
export function esPorErrorDeRegistro(antes: DescuentoDto, causa: CausaDeAnulacion | undefined): boolean {
  if (antes.clase !== 'deuda_con_el_patrono') {
    if (causa === 'registro_por_error' && antes.clase === 'anticipo') return anticipoPorError(antes);
    if (causa === 'registro_por_error') throw new RegistroPorErrorSoloEnDeudas();
    return false;
  }
  if (causa === undefined) throw new CausaDeAnulacionObligatoria();
  return causa === 'registro_por_error';
}

/**
 * La remisión de lo ya descontado en planilla va antes que «ya se descontó»: quien dice que se registró por error no debe
 * terminar el descuento, porque sería perdonarlo (§37.29, 4). Solo en anticipos sin movimiento de Bancos y en deudas.
 * @throws RegistroPorErrorConMovimientos
 */
export function exigirSinNadaDescontado(antes: DescuentoDto, causa: CausaDeAnulacion | undefined): void {
  if (causa !== 'registro_por_error' || aCentavos(antes.descontado ?? '0') === 0) return;
  if (antes.clase === 'anticipo' && antes.movimientoId === null) {
    throw new RegistroPorErrorConMovimientos(MENSAJE_DE_ANTICIPO_YA_PAGADO);
  }
  if (antes.clase === 'deuda_con_el_patrono') throw new RegistroPorErrorConMovimientos(MENSAJE_DE_DEUDA_YA_DESCONTADA);
}

interface Dependencias {
  condonaciones: Pick<RepositorioDeCondonaciones, 'hayDe'>;
  politicas: Pick<PoliticasDeAnticipos, 'separacionDeFunciones'>;
}

const tieneMovimientos = (antes: DescuentoDto): boolean =>
  aCentavos(antes.abonado ?? '0') > 0 || aCentavos(antes.reintegrado ?? '0') > 0;

/** Un anticipo del que la persona ya devolvió algo, en abonos o en planillas. */
const pagoAlgo = (antes: DescuentoDto): boolean =>
  antes.clase === 'anticipo' && aCentavos(antes.abonado ?? '0') + aCentavos(antes.descontado ?? '0') > 0;

/** @throws RegistroPorErrorConMovimientos, con la remisión si la persona ya pagó parte de un anticipo. */
async function exigirSinMovimientos(condonaciones: Dependencias['condonaciones'], antes: DescuentoDto): Promise<void> {
  if (pagoAlgo(antes)) throw new RegistroPorErrorConMovimientos(MENSAJE_DE_ANTICIPO_YA_PAGADO);
  if (tieneMovimientos(antes) || (await condonaciones.hayDe(antes.id))) throw new RegistroPorErrorConMovimientos();
}

const AVISO_QUIEN_LO_HIZO: AvisoDePago = {
  codigo: 'anula_quien_registro',
  detalle: 'Usted registró, pagó o entregó esta deuda o anticipo y también lo anula por error de registro',
};

/** Préstamo y tienda no hacen partida al registrarse: la salida del dinero o la venta se revisa aparte. */
const AVISO_REVISAR_SALIDA: AvisoDePago = {
  codigo: 'revisar_salida_con_el_contador',
  detalle: 'Si ya registró la salida del dinero o la venta contra esta cuenta, revísela con su contador.',
};

/**
 * Anular por error de registro no condona, pero extingue el mismo saldo: pide los permisos de anular y de condonar y aplica
 * la separación de funciones como al condonar. No se permite si ya hay abonos, reintegros o condonaciones.
 * @throws CondonarSinPermiso, RegistroPorErrorConMovimientos o QuienRegistroOPagoNoCondona
 */
export async function revisarAnulacionPorError(
  { condonaciones, politicas }: Dependencias,
  datos: { operador: Operador; antes: DescuentoDto; vista: VistaDeDescuentos },
): Promise<AvisoDePago[]> {
  const { operador, antes, vista } = datos;
  if (!vista.condonarAnticipos) throw new CondonarSinPermiso();
  await exigirSinMovimientos(condonaciones, antes);
  const sinRevisar = antes.clase === 'anticipo' || antes.subtipoDeDeuda === 'danos';
  const avisos: AvisoDePago[] = sinRevisar ? [] : [AVISO_REVISAR_SALIDA];
  if (!participoEnElDescuento(antes, operador.usuarioId)) return avisos;
  if ((await politicas.separacionDeFunciones(operador)) === 'bloquear') throw new QuienRegistroOPagoNoCondona();
  return [AVISO_QUIEN_LO_HIZO, ...avisos];
}

/** La entrada `anterior` de la auditoría: la marca de error de registro y el saldo que se extinguió. */
export const anteriorPorError = (antes: DescuentoDto) => ({
  ...antes,
  errorDeRegistro: true,
  ...(antes.saldo === null ? { saldoDesconocido: true } : { saldoAnuladoCentavos: aCentavos(antes.saldo) }),
});
