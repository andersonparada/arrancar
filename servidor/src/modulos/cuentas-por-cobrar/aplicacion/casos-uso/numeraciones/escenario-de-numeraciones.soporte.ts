import { randomUUID } from 'node:crypto';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  RelojFijo,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CajasEnMemoria, NumeracionesEnMemoria } from '../../../pruebas/dobles-de-numeraciones.js';
import type { SolicitudDeNumeracionNueva } from '../../dto/numeracion.dto.js';
import { ActualizarNumeracion } from './actualizar-numeracion.js';
import { CrearNumeracion } from './crear-numeracion.js';
import { EliminarNumeracion } from './eliminar-numeracion.js';
import { FijarNumeroInicial } from './fijar-numero-inicial.js';
import { ListarNumeraciones } from './listar-numeraciones.js';
import { ReemplazarNumeracion } from './reemplazar-numeracion.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

export const FORMA = randomUUID();
export const CAJA_A = randomUUID();
export const CAJA_B = randomUUID();
/** Ve todas las cajas. */
export const dueno = operadorDePrueba({ recursosAlcanceTotal: ['cuentas-por-cobrar.cajas'] });
/** Solo tiene asignada la caja A. */
export const cajeroDeA = operadorDePrueba({ recursosAlcanceTotal: [] });

export const nueva = (cambios: Partial<SolicitudDeNumeracionNueva> = {}): SolicitudDeNumeracionNueva => ({
  nombre: 'Ventas de mostrador',
  documento: 'venta',
  formaId: FORMA,
  cajaId: null,
  prefijo: 'cv',
  ...cambios,
});

/** Los casos de uso con dobles en memoria: dos cajas, una forma de control y un cajero con la caja A asignada. */
export function armarNumeraciones() {
  const registros = new NumeracionesEnMemoria();
  const cajas = new CajasEnMemoria();
  cajas.cajas.add(CAJA_A).add(CAJA_B);
  cajas.formas.set(FORMA, 'control');
  cajas.asignaciones.set(cajeroDeA.usuarioId, [CAJA_A]);
  const auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    guardia: guardiaDePrueba(),
    repositorio: registros,
    consultas: registros,
    referencias: cajas,
    cajas,
    correlativos: new CorrelativosEnMemoria(),
    reloj: new RelojFijo(),
    auditoria,
  };
  const casos = {
    listar: new ListarNumeraciones(dependencias),
    crear: new CrearNumeracion(dependencias),
    actualizar: new ActualizarNumeracion(dependencias),
    reemplazar: new ReemplazarNumeracion(dependencias),
    fijar: new FijarNumeroInicial(dependencias),
    eliminar: new EliminarNumeracion(dependencias),
  };
  return { casos, registros, cajas, auditoria };
}
