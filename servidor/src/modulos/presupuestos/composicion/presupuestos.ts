import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/presupuestos-pedido.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { ComprobarDisponible } from '../aplicacion/casos-uso/disponible/comprobar-disponible.js';
import { ActualizarPresupuesto } from '../aplicacion/casos-uso/presupuestos/actualizar-presupuesto.js';
import { AprobarPresupuesto } from '../aplicacion/casos-uso/presupuestos/aprobar-presupuesto.js';
import { CambiarPrincipal } from '../aplicacion/casos-uso/presupuestos/cambiar-principal.js';
import { ConsultarContraReal } from '../aplicacion/casos-uso/presupuestos/consultar-contra-real.js';
import { ExportarContraReal } from '../aplicacion/casos-uso/presupuestos/exportar-contra-real.js';
import { EscritorDeContraRealExceljs } from '../infraestructura/escritor-de-contra-real.exceljs.js';
import { IdentidadDeLaEmpresaEnMediador } from '../infraestructura/identidad-de-la-empresa-en-mediador.js';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../core/compartido/dominio/fecha-local.js';
import type { DependenciasDePresupuestos } from '../aplicacion/casos-uso/presupuestos/dependencias-de-presupuestos.js';
import { EnlacesContablesDrizzle } from '../infraestructura/persistencia/enlaces-contables.drizzle.js';
import { LoPedidoEnMediador } from '../infraestructura/lo-pedido-en-mediador.js';
import { PlanDelReporteDrizzle } from '../infraestructura/persistencia/plan-del-reporte.drizzle.js';
import { RealContableDrizzle } from '../infraestructura/persistencia/real-contable.drizzle.js';
import { RealDeComprasDrizzle } from '../infraestructura/persistencia/real-de-compras.drizzle.js';
import { CopiarPresupuesto } from '../aplicacion/casos-uso/presupuestos/copiar-presupuesto.js';
import { CrearPresupuesto } from '../aplicacion/casos-uso/presupuestos/crear-presupuesto.js';
import { EliminarPresupuesto } from '../aplicacion/casos-uso/presupuestos/eliminar-presupuesto.js';
import { ListarPresupuestos } from '../aplicacion/casos-uso/presupuestos/listar-presupuestos.js';
import { ObtenerPresupuesto } from '../aplicacion/casos-uso/presupuestos/obtener-presupuesto.js';
import { PresupuestosControlador } from '../http/presupuestos.controlador.js';
import { rutasPresupuestos } from '../http/presupuestos.rutas.js';
import { dependenciasDePresupuestos } from './dependencias.js';

function contraReal({ unidadDeTrabajo, repositorio }: DependenciasDePresupuestos) {
  return new ConsultarContraReal({
    unidadDeTrabajo,
    repositorio,
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
    plan: new PlanDelReporteDrizzle(),
    contable: new RealContableDrizzle(),
    compras: new RealDeComprasDrizzle(),
    pedido: new LoPedidoEnMediador(),
    enlaces: new EnlacesContablesDrizzle(),
    reloj: dependenciasCompartidas().reloj,
  });
}

/** Lo que Órdenes de compra pregunta antes de enviar una orden: solo para avisar. */
function responderDisponible(consultar: ConsultarContraReal, { repositorio }: DependenciasDePresupuestos) {
  const comprobar = new ComprobarDisponible({
    ...{ repositorio, contraReal: consultar },
    reloj: dependenciasCompartidas().reloj,
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
    plan: new PlanDelReporteDrizzle(),
    enlaces: new EnlacesContablesDrizzle(),
  });
  mediador.responder('presupuestos', 'presupuestos.disponible', async (consulta, operador) => ({
    excedidos: await comprobar.ejecutar(operador, consulta),
  }));
}

function exportarContraReal(consultar: ConsultarContraReal, obtener: ObtenerPresupuesto) {
  return new ExportarContraReal({
    consultar,
    obtener,
    identidad: new IdentidadDeLaEmpresaEnMediador(),
    escritor: new EscritorDeContraRealExceljs(),
    hoy: () => fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION),
  });
}

/** Raíz de composición de los presupuestos: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDePresupuestos() {
  const dependencias = dependenciasDePresupuestos();
  const aprobacion = {
    ...dependencias,
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
    ahora: () => new Date(),
  };
  const obtener = new ObtenerPresupuesto(dependencias);
  const consultar = contraReal(dependencias);
  responderDisponible(consultar, dependencias);
  const casos = {
    listar: new ListarPresupuestos(dependencias),
    obtener,
    crear: new CrearPresupuesto(dependencias),
    actualizar: new ActualizarPresupuesto(dependencias),
    eliminar: new EliminarPresupuesto(dependencias),
    aprobar: new AprobarPresupuesto(aprobacion),
    principal: new CambiarPrincipal(dependencias),
    copiar: new CopiarPresupuesto(dependencias),
    contraReal: consultar,
    exportarContraReal: exportarContraReal(consultar, obtener),
  };
  return rutasPresupuestos(new PresupuestosControlador(casos));
}
