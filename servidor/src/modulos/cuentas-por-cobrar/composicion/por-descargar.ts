import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/inventarios-ordenes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { UsarOtroIngrediente } from '../aplicacion/casos-uso/por-descargar/cambiar-ingrediente.js';
import { DescargarPendientes } from '../aplicacion/casos-uso/por-descargar/descargar-pendientes.js';
import { ListarPorDescargar } from '../aplicacion/casos-uso/por-descargar/listar-por-descargar.js';
import { ResponderRevisionDelCierre } from '../aplicacion/manejadores/responder-revision-del-cierre.js';
import { PorDescargarControlador } from '../http/por-descargar.controlador.js';
import { rutasPorDescargar } from '../http/por-descargar.rutas.js';
import { ControlesEnConfiguracion } from '../infraestructura/controles-en-configuracion.js';
import { ProduccionEnMediador } from '../infraestructura/produccion-en-mediador.js';
import { ModulosDeLaVentaEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { OrdenesDeVentaEnMediador } from '../infraestructura/ordenes-de-venta-en-mediador.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { LecturasDeInventariosDrizzle } from '../infraestructura/persistencia/lecturas-de-inventarios.drizzle.js';
import { PendientesDeDescargaDrizzle } from '../infraestructura/persistencia/pendientes-de-descarga.drizzle.js';
import { RepositorioDeCajasDrizzle } from '../infraestructura/persistencia/repositorio-de-cajas.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

function dependenciasDePendientes() {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  return {
    guardia: guardiaDeFunciones(),
    unidadDeTrabajo,
    auditoria,
    reloj,
    pendientes: new PendientesDeDescargaDrizzle(),
    cajas: new RepositorioDeCajasDrizzle(),
    controles: new ControlesEnConfiguracion(),
    autorizaciones: new AutorizacionesDeCajaDrizzle(),
    ordenes: new OrdenesDeVentaEnMediador(unidadDeTrabajo),
    inventarios: new LecturasDeInventariosDrizzle(),
    modulos: new ModulosDeLaVentaEnRegistro(),
    produccion: new ProduccionEnMediador(),
  };
}

/** Raíz de composición de la bandeja «Por descargar». */
export function rutasDeLoPorDescargar() {
  const dependencias = dependenciasDePendientes();
  return rutasPorDescargar(
    new PorDescargarControlador({
      listar: new ListarPorDescargar(dependencias),
      descargar: new DescargarPendientes(dependencias),
      otroIngrediente: new UsarOtroIngrediente(dependencias),
    }),
  );
}

/** Contesta a Inventarios antes de cerrar un mes. Devuelve un plugin vacío para encajar en la lista de rutas. */
export function responderElCierreDeInventarios(): FastifyPluginAsync {
  const responder = new ResponderRevisionDelCierre({
    guardia: guardiaDeFunciones(),
    pendientes: new PendientesDeDescargaDrizzle(),
  });
  mediador.responder('cuentas-por-cobrar', 'inventarios.revisar_cierre_del_mes', ({ periodo }, operador) =>
    responder.ejecutar(operador, periodo),
  );
  return async () => {};
}
