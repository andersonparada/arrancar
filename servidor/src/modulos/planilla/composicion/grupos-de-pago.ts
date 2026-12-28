import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import {
  ListarGruposParaAsignar,
  ListarUsuariosDeGrupo,
  ListarUsuariosParaAccesos,
  ObtenerAccesosDeUsuario,
} from '../aplicacion/casos-uso/accesos/consultas-de-accesos.js';
import { ReemplazarAccesosDeUsuario } from '../aplicacion/casos-uso/accesos/reemplazar-accesos-de-usuario.js';
import { AccesosAGruposControlador, rutasAccesosAGrupos } from '../http/accesos-a-grupos.http.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { GrupoDePagoDto, SolicitudDeGrupoDePago } from '../aplicacion/dto/grupo-de-pago.dto.js';
import { columnasDeGruposDePago } from '../http/grupos-de-pago.columnas.js';
import { esquemaGrupoDePago } from '../http/grupos-de-pago.esquemas-http.js';
import { ActualizarGrupoDePago } from '../aplicacion/casos-uso/grupos-de-pago/actualizar-grupo-de-pago.js';
import { CrearGrupoDePago } from '../aplicacion/casos-uso/grupos-de-pago/crear-grupo-de-pago.js';
import { EliminarGrupoDePago } from '../aplicacion/casos-uso/grupos-de-pago/eliminar-grupo-de-pago.js';
import { ListarGruposDePago } from '../aplicacion/casos-uso/grupos-de-pago/listar-grupos-de-pago.js';
import { ObtenerGrupoDePago } from '../aplicacion/casos-uso/grupos-de-pago/obtener-grupo-de-pago.js';
import { GruposDePagoControlador } from '../http/grupos-de-pago.controlador.js';
import { rutasGruposDePago } from '../http/grupos-de-pago.rutas.js';
import {
  ConsultasDeAccesosAGruposDrizzle,
  AsignacionesDeGruposDrizzle,
} from '../infraestructura/persistencia/asignaciones-de-grupos.drizzle.js';
import { ConsultasGruposDePagoDrizzle } from '../infraestructura/persistencia/consultas-grupos-de-pago.drizzle.js';
import { RepositorioGruposDePagoDrizzle } from '../infraestructura/persistencia/repositorio-grupos-de-pago.drizzle.js';

const dependenciasDeGruposDePago = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioGruposDePagoDrizzle(),
  consultas: new ConsultasGruposDePagoDrizzle(),
  accesos: new ConsultasDeAccesosAGruposDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeGruposDePago>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarGruposDePago(dependencias),
  obtener: new ObtenerGrupoDePago(dependencias),
  crear: new CrearGrupoDePago(dependencias),
  actualizar: new ActualizarGrupoDePago(dependencias),
  eliminar: new EliminarGrupoDePago(dependencias),
});

/** El Excel pide lo mismo que el formulario: la fecha solo va en semanales y catorcenales, y el día en los demás. */
const paraElExcel = (grupo: GrupoDePagoDto): GrupoDePagoDto =>
  grupo.periodicidad === 'semanal' || grupo.periodicidad === 'catorcenal'
    ? { ...grupo, diaDeDescanso: undefined as unknown as number }
    : { ...grupo, fechaAncla: null as unknown as string };

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeGruposDePago(casos: ReturnType<typeof casosDeUso>, _dependencias: Dependencias) {
  return crearIntercambio<GrupoDePagoDto, SolicitudDeGrupoDePago>({
    nombre: 'Grupos de pago',
    columnas: columnasDeGruposDePago(),
    validar: validadorDeZod(esquemaGrupoDePago),
    listar: async (operador) => (await casos.listar.ejecutar(operador)).map(paraElExcel),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los grupos de pago: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeGruposDePago() {
  const dependencias = dependenciasDeGruposDePago();
  const casos = casosDeUso(dependencias);
  return rutasGruposDePago(new GruposDePagoControlador(casos), intercambioDeGruposDePago(casos, dependencias));
}

/** Raíz de composición de la ventana de accesos a grupos de pago. */
export function rutasDeAccesosAGrupos() {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo,
    auditoria,
    consultas: new ConsultasGruposDePagoDrizzle(),
    asignaciones: new AsignacionesDeGruposDrizzle(),
    permisosDeUsuario,
  };
  return rutasAccesosAGrupos(
    new AccesosAGruposControlador({
      listarGrupos: new ListarGruposParaAsignar(dependencias),
      listarUsuarios: new ListarUsuariosParaAccesos(dependencias),
      obtenerAccesos: new ObtenerAccesosDeUsuario(dependencias),
      reemplazarAccesos: new ReemplazarAccesosDeUsuario(dependencias),
      listarUsuariosDeGrupo: new ListarUsuariosDeGrupo({
        unidadDeTrabajo,
        consultas: dependencias.consultas,
        accesos: new ConsultasDeAccesosAGruposDrizzle(),
      }),
    }),
  );
}
