import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { DependenciasDePresupuesto } from '../aplicacion/casos-uso/presupuesto/dependencias-de-presupuesto.js';
import { CopiarPresupuesto } from '../aplicacion/casos-uso/presupuesto/copiar-presupuesto.js';
import { EliminarRenglonDePresupuesto } from '../aplicacion/casos-uso/presupuesto/eliminar-renglon-de-presupuesto.js';
import { GuardarRenglonDePresupuesto } from '../aplicacion/casos-uso/presupuesto/guardar-renglon-de-presupuesto.js';
import { ListarPresupuesto } from '../aplicacion/casos-uso/presupuesto/listar-presupuesto.js';
import type { RenglonDePresupuestoDto } from '../aplicacion/dto/presupuesto.dto.js';
import { columnasDePresupuesto } from '../http/presupuesto.columnas.js';
import { PresupuestoControlador } from '../http/presupuesto.controlador.js';
import { esquemaRenglonDePresupuesto, type RenglonSolicitado } from '../http/presupuesto.esquemas-http.js';
import { rutasPresupuesto } from '../http/presupuesto.rutas.js';
import { ConsultasCiclosDrizzle } from '../infraestructura/persistencia/consultas-ciclos.drizzle.js';
import { ConsultasDePresupuestoDrizzle } from '../infraestructura/persistencia/consultas-de-presupuesto.drizzle.js';
import { ConsultasRubrosDrizzle } from '../infraestructura/persistencia/consultas-rubros.drizzle.js';
import { ConsultasTiposDeLaborDrizzle } from '../infraestructura/persistencia/consultas-tipos-de-labor.drizzle.js';
import { opcionesDeArticulos } from '../infraestructura/persistencia/opciones-de-articulos.drizzle.js';
import { ReferenciasDePresupuestoDrizzle } from '../infraestructura/persistencia/referencias-de-presupuesto.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioDePresupuestoDrizzle } from '../infraestructura/persistencia/repositorio-de-presupuesto.drizzle.js';

function dependenciasDePresupuesto(): DependenciasDePresupuesto {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    ciclos: new RepositorioCiclosDrizzle(),
    consultasDeCiclos: new ConsultasCiclosDrizzle(),
    repositorio: new RepositorioDePresupuestoDrizzle(),
    consultas: new ConsultasDePresupuestoDrizzle(),
    referencias: new ReferenciasDePresupuestoDrizzle(),
  };
}

/** El Excel del presupuesto de un ciclo; cada fila pasa por las mismas reglas que el formulario. */
function intercambioDePresupuesto(guardar: GuardarRenglonDePresupuesto, listar: ListarPresupuesto) {
  return (cicloId: string) =>
    crearIntercambio<RenglonDePresupuestoDto, RenglonSolicitado>({
      nombre: 'Presupuesto',
      columnas: columnasDePresupuesto({
        rubros: opcionesDe(new ConsultasRubrosDrizzle(), 'nombre'),
        tiposDeLabor: opcionesDe(new ConsultasTiposDeLaborDrizzle(), 'nombre'),
        articulos: opcionesDeArticulos,
      }),
      validar: validadorDeZod(esquemaRenglonDePresupuesto),
      listar: (operador) => listar.ejecutar(operador, cicloId),
      crear: (operador, solicitud) => guardar.ejecutar(operador, { cicloId, renglonId: null, solicitud }),
    });
}

/** Raíz de composición del presupuesto de los ciclos. */
export function rutasDePresupuesto() {
  const dependencias = dependenciasDePresupuesto();
  const casos = {
    listar: new ListarPresupuesto(dependencias),
    guardar: new GuardarRenglonDePresupuesto(dependencias),
    eliminar: new EliminarRenglonDePresupuesto(dependencias),
    copiar: new CopiarPresupuesto(dependencias),
  };
  return rutasPresupuesto(new PresupuestoControlador(casos), intercambioDePresupuesto(casos.guardar, casos.listar));
}
