import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { ActualizarPresupuesto } from '../aplicacion/casos-uso/presupuestos/actualizar-presupuesto.js';
import { AprobarPresupuesto } from '../aplicacion/casos-uso/presupuestos/aprobar-presupuesto.js';
import { CambiarPrincipal } from '../aplicacion/casos-uso/presupuestos/cambiar-principal.js';
import { ConsultarContraReal } from '../aplicacion/casos-uso/presupuestos/consultar-contra-real.js';
import type { DependenciasDePresupuestos } from '../aplicacion/casos-uso/presupuestos/dependencias-de-presupuestos.js';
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
  const casos = {
    listar: new ListarPresupuestos(dependencias),
    obtener: new ObtenerPresupuesto(dependencias),
    crear: new CrearPresupuesto(dependencias),
    actualizar: new ActualizarPresupuesto(dependencias),
    eliminar: new EliminarPresupuesto(dependencias),
    aprobar: new AprobarPresupuesto(aprobacion),
    principal: new CambiarPrincipal(dependencias),
    copiar: new CopiarPresupuesto(dependencias),
    contraReal: contraReal(dependencias),
  };
  return rutasPresupuestos(new PresupuestosControlador(casos));
}
