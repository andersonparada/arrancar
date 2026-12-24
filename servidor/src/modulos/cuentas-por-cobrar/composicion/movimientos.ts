import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { Autorizantes } from '../aplicacion/apoyo/autorizaciones/autorizantes.js';
import { AnularMovimiento } from '../aplicacion/casos-uso/movimientos/anular-movimiento.js';
import {
  AbrirComprobanteDeMovimiento,
  SubirComprobanteDeMovimiento,
} from '../aplicacion/casos-uso/movimientos/comprobante-de-movimiento.js';
import { ConfirmarMovimiento } from '../aplicacion/casos-uso/movimientos/confirmar-movimiento.js';
import type { DependenciasDeMovimientos } from '../aplicacion/apoyo/movimientos/dependencias-de-movimientos.js';
import { ListarNotasParaConfirmar } from '../aplicacion/casos-uso/movimientos/listar-notas-para-confirmar.js';
import { ListarMovimientos } from '../aplicacion/casos-uso/movimientos/listar-movimientos.js';
import { ObtenerMovimiento } from '../aplicacion/casos-uso/movimientos/obtener-movimiento.js';
import { RechazarMovimiento } from '../aplicacion/casos-uso/movimientos/rechazar-movimiento.js';
import { ObtenerCatalogosDeLaCaja } from '../aplicacion/casos-uso/movimientos/obtener-catalogos-de-la-caja.js';
import { RegistrarMovimiento } from '../aplicacion/casos-uso/movimientos/registrar-movimiento.js';
import { OrdenDeDepositoDeCajaEnMediador } from '../infraestructura/ordenes-de-deposito-de-caja-en-mediador.js';
import { NotasDeBancosParaCajaDrizzle } from '../infraestructura/persistencia/notas-de-bancos-para-caja.drizzle.js';
import { ComprobantesDeMovimientosControlador } from '../http/comprobantes-de-movimientos.controlador.js';
import { rutasDeComprobantes } from '../http/comprobantes-de-movimientos.rutas.js';
import { MovimientosControlador } from '../http/movimientos.controlador.js';
import { rutasMovimientos } from '../http/movimientos.rutas.js';
import { rutasCatalogosDeLaCaja } from '../http/catalogos-de-la-caja.rutas.js';
import { ConsultasConceptosDeCajaDrizzle } from '../infraestructura/persistencia/consultas-conceptos-de-caja.drizzle.js';
import { ConsultasMediosDePagoDrizzle } from '../infraestructura/persistencia/consultas-medios-de-pago.drizzle.js';
import { RepositorioConceptosDeCajaDrizzle } from '../infraestructura/persistencia/repositorio-conceptos-de-caja.drizzle.js';
import { RepositorioMediosDePagoDrizzle } from '../infraestructura/persistencia/repositorio-medios-de-pago.drizzle.js';
import { ComprasDeInventarioPendiente } from '../infraestructura/compras-de-inventario-pendiente.js';
import { ComprobantesDeMovimientosDrizzle } from '../infraestructura/persistencia/comprobantes-de-movimientos.drizzle.js';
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
import { guardiaDeFunciones } from './funciones.js';

const autorizantesDeCaja = () =>
  new Autorizantes({
    accesos: new ConsultasDeAccesosACajasDrizzle(),
    permisosDeUsuario,
    autorizantes: new ConsultasDeAutorizantesDrizzle(),
  });

const dependenciasDeMovimientos = (): DependenciasDeMovimientos => {
  const guardia = guardiaDeFunciones();
  const { auditoria, reloj, correlativos, documentos } = dependenciasCompartidas();
  return {
    guardia,
    auditoria,
    reloj,
    correlativos,
    documentos,
    comprobantes: new ComprobantesDeMovimientosDrizzle(),
    permisosDeUsuario,
    consultas: new ConsultasDeMovimientosDrizzle(),
    turnos: new RepositorioDeTurnosDrizzle(),
    movimientos: new RepositorioDeMovimientosDrizzle(),
    cajas: new ConsultasDeCajasDrizzle(),
    catalogo: new CatalogoDeCajaDrizzle(),
    controles: new ControlesDeCajaEnConfiguracion(),
    funciones: new FuncionesDeEmpresaDrizzle(new ModulosActivosDeLaCuentaEnRegistro()),
    autorizaciones: new AutorizacionesDeCajaDrizzle(),
    autorizantes: autorizantesDeCaja(),
    compras: new ComprasDeInventarioPendiente(),
    notasDeBancos: new NotasDeBancosParaCajaDrizzle(),
    ordenesAlBanco: new OrdenDeDepositoDeCajaEnMediador(),
  };
};

const casosDeUso = (dependencias: DependenciasDeMovimientos) => ({
  listar: new ListarMovimientos(dependencias),
  obtener: new ObtenerMovimiento(dependencias),
  registrar: new RegistrarMovimiento(dependencias),
  anular: new AnularMovimiento(dependencias),
  confirmar: new ConfirmarMovimiento(dependencias),
  rechazar: new RechazarMovimiento(dependencias),
  notasParaConfirmar: new ListarNotasParaConfirmar({ ...dependencias, guardia: guardiaDeFunciones() }),
});

const catalogosDeLaCaja = () =>
  new ObtenerCatalogosDeLaCaja({
    guardia: guardiaDeFunciones(),
    permisosDeUsuario,
    medios: { consultas: new ConsultasMediosDePagoDrizzle(), repositorio: new RepositorioMediosDePagoDrizzle() },
    conceptos: {
      consultas: new ConsultasConceptosDeCajaDrizzle(),
      repositorio: new RepositorioConceptosDeCajaDrizzle(),
    },
  });

/** Raíz de composición de los movimientos de caja y de sus comprobantes. */
export function rutasDeMovimientos(): FastifyPluginAsyncZod {
  const dependencias = dependenciasDeMovimientos();
  const comprobantes = new ComprobantesDeMovimientosControlador({
    subir: new SubirComprobanteDeMovimiento(dependencias),
    abrir: new AbrirComprobanteDeMovimiento(dependencias),
  });
  const movimientos = rutasMovimientos(new MovimientosControlador(casosDeUso(dependencias)));
  return async (app) => {
    await app.register(movimientos);
    await app.register(rutasCatalogosDeLaCaja(catalogosDeLaCaja()));
    await app.register(rutasDeComprobantes(comprobantes));
  };
}
