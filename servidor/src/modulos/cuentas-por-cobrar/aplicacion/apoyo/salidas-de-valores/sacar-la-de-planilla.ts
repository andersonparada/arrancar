import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SalidaParaPlanilla } from '../../../../core/contratos/planilla-dinero-guardado.contratos.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { EfectivoDeUnPagoAnulado, EfectivoGuardadoInsuficiente } from '../../../dominio/salidas/errores-de-salidas.js';
import { contenidoDeLaSalida, type SalidaDeValores } from '../../../dominio/salidas/salida-de-valores.js';
import type { DependenciasDeSalidas } from './dependencias-de-salidas.js';
import { exigirPermisoDeSacar } from './exigir-permiso-de-sacar.js';
import { registrarLaSalida } from './registrar-la-salida.js';
import { revisarLaSalida } from './revisar-la-salida.js';

export interface DependenciasDeSalidasDePlanilla extends DependenciasDeSalidas {
  permisosDeUsuario: PermisosDeUsuario;
}

const MOTIVO = 'Pago anotado en Planilla';

/** Si no alcanzó y lo de un pago anulado volvió después de esa fecha, se dice eso; cualquier otro rechazo sigue igual. */
async function explicarElPagoAnulado(
  { salidas }: DependenciasDeSalidasDePlanilla,
  { rechazo, pagosAnulados, fecha, hoy }: { rechazo: unknown; pagosAnulados: string[]; fecha: string; hoy: string },
): Promise<never> {
  if (!(rechazo instanceof EfectivoGuardadoInsuficiente)) throw rechazo;
  const anuladoEl = await salidas.anuladaDespuesDe(pagosAnulados, fecha);
  throw anuladoEl ? new EfectivoDeUnPagoAnulado(anuladoEl, hoy) : rechazo;
}

/**
 * La salida que paga un pago o un anticipo de Planilla, con el candado del dinero ya puesto. La comparación con el saldo
 * va de última (`revisarLaSalida`).
 * @throws AccesoDenegado, SalidaInvalida, DineroYaContado, MesDeSalidaCerrado, EfectivoGuardadoInsuficiente
 */
export async function sacarLaDePlanilla(
  dependencias: DependenciasDeSalidasDePlanilla,
  operador: Operador,
  { fecha, montoCentavos, pagosAnulados = [], motivo = MOTIVO, ...pedido }: SalidaParaPlanilla,
): Promise<SalidaDeValores> {
  const { permisosDeUsuario, reloj } = dependencias;
  await exigirPermisoDeSacar(permisosDeUsuario, operador);
  const contenido = contenidoDeLaSalida({
    ...pedido,
    destino: 'planilla',
    efectivoCentavos: montoCentavos,
    motivo,
  });
  const hoy = await reloj.hoy(operador);
  await revisarLaSalida(dependencias, operador, { contenido, fecha, hoy }).catch((rechazo: unknown) =>
    explicarElPagoAnulado(dependencias, { rechazo, pagosAnulados, fecha, hoy }),
  );
  const huella = { claveDeIdempotencia: null, hashDelContenido: null };
  return registrarLaSalida(dependencias, {
    ...{ empresaId: operador.empresaId, contenido, fecha, huella },
    conceptoNombre: null,
  });
}
