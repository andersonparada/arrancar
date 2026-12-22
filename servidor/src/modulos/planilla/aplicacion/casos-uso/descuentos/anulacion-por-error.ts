import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  CausaDeAnulacionObligatoria,
  RegistroPorErrorConMovimientos,
  RegistroPorErrorSoloEnDeudas,
} from '../../../dominio/errores-de-anulacion-por-error.js';
import { QuienRegistroOPagoNoCondona } from '../../../dominio/errores-de-descuento.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { RepositorioDeCondonaciones } from '../../puertos/puertos-de-condonaciones.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import { CondonarSinPermiso } from './errores-de-anticipos.js';

/** Por qué se anula una deuda con el patrono: se registró mal o se le perdona al trabajador. No hay valor propuesto. */
export const CAUSAS_DE_ANULACION = ['registro_por_error', 'condonacion'] as const;
export type CausaDeAnulacion = (typeof CAUSAS_DE_ANULACION)[number];

/**
 * ¿Se anula por error de registro? En una deuda con el patrono hay que decirlo; las demás clases no lo ofrecen.
 * @throws CausaDeAnulacionObligatoria o RegistroPorErrorSoloEnDeudas
 */
export function esPorErrorDeRegistro(antes: DescuentoDto, causa: CausaDeAnulacion | undefined): boolean {
  if (antes.clase !== 'deuda_con_el_patrono') {
    if (causa === 'registro_por_error') throw new RegistroPorErrorSoloEnDeudas();
    return false;
  }
  if (causa === undefined) throw new CausaDeAnulacionObligatoria();
  return causa === 'registro_por_error';
}

interface Dependencias {
  condonaciones: Pick<RepositorioDeCondonaciones, 'hayDe'>;
  politicas: Pick<PoliticasDeAnticipos, 'separacionDeFunciones'>;
}

const tieneMovimientos = (antes: DescuentoDto): boolean =>
  aCentavos(antes.abonado ?? '0') > 0 || aCentavos(antes.reintegrado ?? '0') > 0;

const AVISO_QUIEN_LO_HIZO: AvisoDePago = {
  codigo: 'anula_quien_registro',
  detalle: 'Usted registró esta deuda y también la anula por error de registro',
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
  if (tieneMovimientos(antes) || (await condonaciones.hayDe(antes.id))) throw new RegistroPorErrorConMovimientos();
  const avisos: AvisoDePago[] = antes.subtipoDeDeuda === 'danos' ? [] : [AVISO_REVISAR_SALIDA];
  if (antes.registradoPor !== operador.usuarioId) return avisos;
  if ((await politicas.separacionDeFunciones(operador)) === 'bloquear') throw new QuienRegistroOPagoNoCondona();
  return [AVISO_QUIEN_LO_HIZO, ...avisos];
}

/** La entrada `anterior` de la auditoría: la marca de error de registro y el saldo que se extinguió. */
export const anteriorPorError = (antes: DescuentoDto) => ({
  ...antes,
  errorDeRegistro: true,
  ...(antes.saldo === null ? { saldoDesconocido: true } : { saldoAnuladoCentavos: aCentavos(antes.saldo) }),
});
