import {
  ConfiguracionDeCobrosEnElSistema,
  EntornoDelCobroEnElSistema,
} from '../infraestructura/entorno-y-configuracion-del-cobro.js';
import { AnulacionDirectaDrizzle } from '../infraestructura/persistencia/anulacion-directa.drizzle.js';
import { RepositorioDeDevolucionesDeVentaDrizzle } from '../infraestructura/persistencia/repositorio-de-devoluciones-de-venta.drizzle.js';
import { RepositorioDeVentasDrizzle } from '../infraestructura/persistencia/repositorio-de-ventas.drizzle.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { CierresDelDepositoEnMediador } from '../infraestructura/cierres-del-deposito-en-mediador.js';
import { DineroGuardadoDrizzle } from '../infraestructura/persistencia/dinero-guardado.drizzle.js';
import { RepositorioDeDepositosDeEfectivoDrizzle } from '../infraestructura/persistencia/repositorio-de-depositos-de-efectivo.drizzle.js';
import { duenosDeEmpresas, permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { verificadorDeCredencial } from '../../core/identidad/contexto.js';
import { PreparadorDeDevolucion } from '../aplicacion/apoyo/devoluciones/preparador-de-devolucion.js';
import { dependenciasDeDevolver } from './devoluciones.js';
import { PreparadorParaAutorizar } from '../aplicacion/apoyo/devoluciones-de-venta/certificada/preparador-para-autorizar.js';
import { dependenciasDeDevolverConCertificador } from './devoluciones-certificadas.js';
import { dependenciasDeDevolverVenta } from './devoluciones-de-venta.js';
import { ObtenerCajaDeAutorizaciones } from '../aplicacion/casos-uso/autorizaciones/obtener-caja-de-autorizaciones.js';
import { SolicitarAutorizacion } from '../aplicacion/casos-uso/autorizaciones/solicitar-autorizacion.js';
import { VerQuienAutoriza } from '../aplicacion/casos-uso/autorizaciones/ver-quien-autoriza.js';
import { AutorizacionesControlador } from '../http/autorizaciones.controlador.js';
import { rutasAutorizaciones } from '../http/autorizaciones.rutas.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { ConsultasDeCajasDrizzle } from '../infraestructura/persistencia/consultas-de-cajas.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';
import { preparadorDeVencidos } from './lotes-vencidos.js';

/** Lo que se mira para autorizar la corrección de un depósito. */
function piezasDeDepositos() {
  return {
    depositos: new RepositorioDeDepositosDeEfectivoDrizzle(),
    dinero: new DineroGuardadoDrizzle(),
    cierres: new CierresDelDepositoEnMediador(new PeriodosContablesEnMediador()),
  };
}

/** Lo que la ventana pregunta antes de escribir las credenciales. */
function verQuienAutoriza(guardia: ReturnType<typeof guardiaDeFunciones>) {
  return new VerQuienAutoriza({
    guardia,
    permisosDeUsuario,
    cajas: new ConsultasDeCajasDrizzle(),
    accesos: new ConsultasDeAccesosACajasDrizzle(),
    autorizantes: new ConsultasDeAutorizantesDrizzle(),
    configuracion: new ConfiguracionDeCobrosEnElSistema(),
  });
}

/** Los que calculan en el servidor la huella y el monto de una devolución, de saldo o de mercadería. */
const preparadoresDeDevoluciones = () => ({
  devoluciones: new PreparadorDeDevolucion(dependenciasDeDevolver(), permisosDeUsuario),
  devolucionesDeVenta: new PreparadorParaAutorizar(
    dependenciasDeDevolverConCertificador(dependenciasDeDevolverVenta()),
  ),
  ventasPorRebajar: new RepositorioDeDevolucionesDeVentaDrizzle(),
});

/** Raíz de composición de las autorizaciones de una segunda persona en la caja. */
export function rutasDeAutorizaciones() {
  const guardia = guardiaDeFunciones();
  const { auditoria, reloj } = dependenciasCompartidas();
  const solicitar = new SolicitarAutorizacion({
    guardia,
    auditoria,
    reloj,
    permisosDeUsuario,
    duenos: duenosDeEmpresas,
    ventas: new RepositorioDeVentasDrizzle(),
    anulacionDirecta: new AnulacionDirectaDrizzle(),
    entorno: new EntornoDelCobroEnElSistema(),
    ...piezasDeDepositos(),
    verificador: verificadorDeCredencial,
    cajas: new ConsultasDeCajasDrizzle(),
    accesos: new ConsultasDeAccesosACajasDrizzle(),
    autorizantes: new ConsultasDeAutorizantesDrizzle(),
    autorizaciones: new AutorizacionesDeCajaDrizzle(),
    vencidos: preparadorDeVencidos(),
    ...preparadoresDeDevoluciones(),
  });
  const obtenerCaja = new ObtenerCajaDeAutorizaciones({ guardia, cajas: new ConsultasDeCajasDrizzle() });
  const quienAutoriza = verQuienAutoriza(guardia);
  return rutasAutorizaciones(new AutorizacionesControlador({ solicitar, obtenerCaja, quienAutoriza }));
}
