import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SalidaParaPlanilla } from '../../../../core/contratos/planilla-dinero-guardado.contratos.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { contenidoDeLaSalida, type SalidaDeValores } from '../../../dominio/salidas/salida-de-valores.js';
import { operadorTienePermiso } from '../../exigir-permiso.js';
import type { DependenciasDeSalidas } from './dependencias-de-salidas.js';
import { registrarLaSalida } from './registrar-la-salida.js';
import { revisarLaSalida } from './revisar-la-salida.js';

export interface DependenciasDeSalidasDePlanilla extends DependenciasDeSalidas {
  permisosDeUsuario: PermisosDeUsuario;
}

const PERMISO_DE_SACAR = 'cuentas-por-cobrar.salidas-de-valores.crear';
const SIN_PERMISO = 'Para pagar con el dinero guardado necesita además el permiso de registrar lo que sale de él.';
const MOTIVO = 'Pago anotado en Planilla';

/**
 * La salida que paga un pago o un anticipo de Planilla, con el candado del dinero ya puesto. La comparación con el saldo
 * va de última (`revisarLaSalida`).
 * @throws AccesoDenegado, SalidaInvalida, DineroYaContado, MesDeSalidaCerrado, EfectivoGuardadoInsuficiente
 */
export async function sacarLaDePlanilla(
  dependencias: DependenciasDeSalidasDePlanilla,
  operador: Operador,
  { fecha, montoCentavos, ...pedido }: SalidaParaPlanilla,
): Promise<SalidaDeValores> {
  const { permisosDeUsuario, reloj } = dependencias;
  if (!(await operadorTienePermiso(permisosDeUsuario, operador, PERMISO_DE_SACAR))) {
    throw new AccesoDenegado(SIN_PERMISO);
  }
  const contenido = contenidoDeLaSalida({
    ...pedido,
    destino: 'planilla',
    efectivoCentavos: montoCentavos,
    motivo: MOTIVO,
  });
  await revisarLaSalida(dependencias, operador, { contenido, fecha, hoy: await reloj.hoy(operador) });
  const huella = { claveDeIdempotencia: null, hashDelContenido: null };
  return registrarLaSalida(dependencias, {
    ...{ empresaId: operador.empresaId, contenido, fecha, huella },
    conceptoNombre: null,
  });
}
