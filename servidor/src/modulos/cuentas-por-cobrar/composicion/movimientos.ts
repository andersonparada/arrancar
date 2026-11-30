import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { Autorizantes } from '../aplicacion/casos-uso/autorizaciones/autorizantes.js';
import { AnularMovimiento } from '../aplicacion/casos-uso/movimientos/anular-movimiento.js';
import { ConfirmarMovimiento } from '../aplicacion/casos-uso/movimientos/confirmar-movimiento.js';
import type { DependenciasDeMovimientos } from '../aplicacion/casos-uso/movimientos/dependencias-de-movimientos.js';
import { ListarMovimientos } from '../aplicacion/casos-uso/movimientos/listar-movimientos.js';
import { ObtenerMovimiento } from '../aplicacion/casos-uso/movimientos/obtener-movimiento.js';
import { RechazarMovimiento } from '../aplicacion/casos-uso/movimientos/rechazar-movimiento.js';
import { RegistrarMovimiento } from '../aplicacion/casos-uso/movimientos/registrar-movimiento.js';
import { MovimientosControlador } from '../http/movimientos.controlador.js';
import { rutasMovimientos } from '../http/movimientos.rutas.js';
import { ComprasDeInventarioPendiente } from '../infraestructura/compras-de-inventario-pendiente.js';
import { ControlesDeCajaEnConfiguracion } from '../infraestructura/controles-de-caja.configuracion.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { CatalogoDeCajaDrizzle } from '../infraestructura/persistencia/catalogo-de-caja.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { ConsultasDeCajasDrizzle } from '../infraestructura/persistencia/consultas-de-cajas.drizzle.js';
import { ConsultasDeMovimientosDrizzle } from '../infraestructura/persistencia/consultas-de-movimientos.drizzle.js';
import { FuncionesDeEmpresaDrizzle } from '../infraestructura/persistencia/funciones-de-empresa.drizzle.js';
import { RepositorioDeMovimientosDrizzle } from '../infraestructura/persistencia/repositorio-de-movimientos.drizzle.js';
import { RepositorioDeTurnosDrizzle } from '../infraestructura/persistencia/repositorio-de-turnos.drizzle.js';

const dependenciasDeMovimientos = (): DependenciasDeMovimientos => {
  const { unidadDeTrabajo, auditoria, reloj, correlativos, fotos } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    correlativos,
    fotos,
    permisosDeUsuario,
    consultas: new ConsultasDeMovimientosDrizzle(),
    turnos: new RepositorioDeTurnosDrizzle(),
    movimientos: new RepositorioDeMovimientosDrizzle(),
    cajas: new ConsultasDeCajasDrizzle(),
    catalogo: new CatalogoDeCajaDrizzle(),
    controles: new ControlesDeCajaEnConfiguracion(),
    funciones: new FuncionesDeEmpresaDrizzle(new ModulosActivosDeLaCuentaEnRegistro()),
    autorizaciones: new AutorizacionesDeCajaDrizzle(),
    autorizantes: new Autorizantes({
      accesos: new ConsultasDeAccesosACajasDrizzle(),
      permisosDeUsuario,
      autorizantes: new ConsultasDeAutorizantesDrizzle(),
    }),
    compras: new ComprasDeInventarioPendiente(),
  };
};

const casosDeUso = (dependencias: DependenciasDeMovimientos) => ({
  listar: new ListarMovimientos(dependencias),
  obtener: new ObtenerMovimiento(dependencias),
  registrar: new RegistrarMovimiento(dependencias),
  anular: new AnularMovimiento(dependencias),
  confirmar: new ConfirmarMovimiento(dependencias),
  rechazar: new RechazarMovimiento(dependencias),
});

/** Raíz de composición de los movimientos de caja. */
export function rutasDeMovimientos() {
  return rutasMovimientos(new MovimientosControlador(casosDeUso(dependenciasDeMovimientos())));
}
