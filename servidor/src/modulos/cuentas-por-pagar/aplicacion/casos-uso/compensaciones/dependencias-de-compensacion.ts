import type { ConsultasDeContrasenas } from '../../puertos/puertos-de-contrasenas.js';
import type { DependenciasDeEfectivo } from '../efectivo/dependencias-de-efectivo.js';
import type { AnularContrasena } from '../contrasenas/anular-contrasena.js';
import type { CrearContrasena } from '../contrasenas/crear-contrasena.js';
import type { DependenciasDeCambiarPagos, DependenciasDeRegistrarPago } from '../pagos/dependencias-de-pagos.js';

/** Si la empresa activa es agente de retención (IVA o ISR) en la fecha. */
export interface EmpresaQueRetiene {
  en(fecha: string): Promise<boolean>;
}

export interface DependenciasDePagarConCompensacion extends DependenciasDeRegistrarPago {
  crearContrasena: Pick<CrearContrasena, 'ejecutar'>;
  empresaQueRetiene: EmpresaQueRetiene;
  fiscal: DependenciasDeEfectivo['fiscal'];
  bancarizacionDelLibro: DependenciasDeEfectivo['bancarizacionDelLibro'];
}

export interface DependenciasDeAnularElPago extends DependenciasDeCambiarPagos {
  consultasDeContrasenas: Pick<ConsultasDeContrasenas, 'detalle'>;
  anularContrasena: Pick<AnularContrasena, 'ejecutar'>;
}
