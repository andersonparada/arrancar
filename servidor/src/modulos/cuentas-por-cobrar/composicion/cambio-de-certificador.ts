import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/facturacion-fel-cambio.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { FormasAlCambiarDeCertificador } from '../aplicacion/apoyo/ventas/certificador/formas-al-cambiar-de-certificador.js';
import { FormasConCertificadorDrizzle } from '../infraestructura/persistencia/formas-con-certificador.drizzle.js';

/** Corre en la transacción de Factura electrónica. */
export function atenderElCambioDeCertificador(): void {
  const { auditoria } = dependenciasCompartidas();
  const formas = new FormasAlCambiarDeCertificador({ formas: new FormasConCertificadorDrizzle(), auditoria });
  const modulo = 'cuentas-por-cobrar';
  mediador.responder(modulo, 'facturacion-fel.formas_de_la_conexion', ({ conexionId }) =>
    formas.queCertificanCon(conexionId),
  );
  mediador.responder(modulo, 'facturacion-fel.pedidos_sin_entregar', ({ conexionId }) =>
    formas.pedidosSinEntregar(conexionId),
  );
  mediador.escuchar(modulo, 'facturacion-fel.conexion_reemplazada', (cambio) => formas.pasar(cambio));
  mediador.escuchar(modulo, 'facturacion-fel.conexion_abandonada', ({ conexionId }) => formas.inactivar(conexionId));
}
