import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { AvisosDelPuesto } from '../aplicacion/avisos-del-puesto.js';
import { InactivarPuesto, ReactivarPuesto } from '../aplicacion/casos-uso/puestos/cambiar-estado-de-puesto.js';
import { CrearPuesto } from '../aplicacion/casos-uso/puestos/crear-puesto.js';
import { EditarPuesto } from '../aplicacion/casos-uso/puestos/editar-puesto.js';
import { EliminarPuesto } from '../aplicacion/casos-uso/puestos/eliminar-puesto.js';
import { ListarPuestos } from '../aplicacion/casos-uso/puestos/listar-puestos.js';
import { ObtenerPuesto } from '../aplicacion/casos-uso/puestos/obtener-puesto.js';
import { ProponerPuesto } from '../aplicacion/casos-uso/puestos/proponer-puesto.js';
import { SembrarConceptosDeLey } from '../aplicacion/casos-uso/conceptos/sembrar-conceptos-de-ley.js';
import { PreparadorDePuesto } from '../aplicacion/preparador-de-puesto.js';
import { PuestosControlador } from '../http/puestos.controlador.js';
import { columnasDePuestos, columnasDePuestosSoloAlExportar, NOTAS_DE_PUESTOS } from '../http/puestos.columnas.js';
import { esquemaPuestoEnExcel } from '../http/puestos.esquemas-http.js';
import { rutasPuestos } from '../http/puestos.rutas.js';
import { ConsultasDeConceptosDelPuestoDrizzle } from '../infraestructura/persistencia/consultas-de-conceptos-del-puesto.drizzle.js';
import { ConsultasDepartamentosParaExcel } from '../infraestructura/persistencia/consultas-departamentos-para-excel.drizzle.js';
import { ConsultasPuestosDrizzle } from '../infraestructura/persistencia/consultas-puestos.drizzle.js';
import { RepositorioConceptosDrizzle } from '../infraestructura/persistencia/repositorio-conceptos.drizzle.js';
import { RepositorioPuestosDrizzle } from '../infraestructura/persistencia/repositorio-puestos.drizzle.js';
import { lectorDeCifras } from './cifras.js';
import { textoDeLosConceptos } from './texto-de-los-conceptos.js';
import type { PuestoDto, SolicitudDePuesto } from '../aplicacion/dto/puesto.dto.js';

function dependenciasDePuestos() {
  const compartidas = dependenciasCompartidas();
  const consultas = new ConsultasPuestosDrizzle();
  const sembrar = new SembrarConceptosDeLey(new RepositorioConceptosDrizzle());
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    repositorio: new RepositorioPuestosDrizzle(),
    consultas,
    preparador: new PreparadorDePuesto(new ConsultasDeConceptosDelPuestoDrizzle(), consultas, (operador) =>
      sembrar.ejecutar(operador),
    ),
    avisos: new AvisosDelPuesto(lectorDeCifras, compartidas.reloj),
  };
}

type Dependencias = ReturnType<typeof dependenciasDePuestos>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarPuestos(dependencias),
  obtener: new ObtenerPuesto(dependencias),
  proponer: new ProponerPuesto(dependencias),
  crear: new CrearPuesto(dependencias),
  editar: new EditarPuesto(dependencias),
  inactivar: new InactivarPuesto(dependencias),
  reactivar: new ReactivarPuesto(dependencias),
  eliminar: new EliminarPuesto(dependencias),
});

/**
 * Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. Las rutas piden
 * `planilla.montos.ver`, así que aquí siempre se ven y se escriben los montos.
 */
function intercambioDePuestos(casos: ReturnType<typeof casosDeUso>) {
  const conMontos = { verMontos: true };
  return crearIntercambio<PuestoDto & { conceptosEnTexto: string }, SolicitudDePuesto>({
    nombre: 'Puestos',
    columnas: columnasDePuestos(opcionesDe(new ConsultasDepartamentosParaExcel(), 'nombre', 'codigo')),
    columnasSoloAlExportar: columnasDePuestosSoloAlExportar,
    notasDeInstrucciones: NOTAS_DE_PUESTOS,
    validar: validadorDeZod(esquemaPuestoEnExcel),
    listar: async (operador) =>
      (await casos.listar.ejecutar(operador, conMontos)).map((puesto) => ({
        ...puesto,
        conceptosEnTexto: textoDeLosConceptos(puesto.conceptos),
      })),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud, conMontos),
  });
}

/** Raíz de composición de los puestos: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDePuestos() {
  const casos = casosDeUso(dependenciasDePuestos());
  return rutasPuestos(new PuestosControlador(casos), intercambioDePuestos(casos));
}
