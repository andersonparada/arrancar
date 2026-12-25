import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AltaRapidaDeTrabajadores } from '../aplicacion/casos-uso/alta-rapida/alta-rapida-de-trabajadores.js';
import { RegistrarEnvioDeCondicionADgt } from '../aplicacion/casos-uso/condiciones/registrar-envio-de-condicion-a-dgt.js';
import { CorregirAntiguedad } from '../aplicacion/casos-uso/trabajadores/corregir-antiguedad.js';
import { CorregirFechaDeInicio } from '../aplicacion/casos-uso/trabajadores/corregir-fecha-de-inicio.js';
import { RegistrarPapelesDelContrato } from '../aplicacion/casos-uso/trabajadores/registrar-papeles-del-contrato.js';
import { ContratosControlador, rutasDeContratos } from '../http/contratos.controlador.js';
import { CorregirCondicion } from '../aplicacion/casos-uso/condiciones/corregir-condicion.js';
import { CrearCondicion } from '../aplicacion/casos-uso/condiciones/crear-condicion.js';
import { EliminarCondicion } from '../aplicacion/casos-uso/condiciones/eliminar-condicion.js';
import { AplicarPuestoACondiciones } from '../aplicacion/casos-uso/puestos-en-condiciones/aplicar-puesto-a-condiciones.js';
import { CondicionesVigentesDelPuesto } from '../aplicacion/casos-uso/puestos-en-condiciones/condiciones-vigentes-del-puesto.js';
import { AnularTerminacion } from '../aplicacion/casos-uso/trabajadores/anular-terminacion.js';
import { CambiarAfiliacion } from '../aplicacion/casos-uso/trabajadores/cambiar-afiliacion.js';
import { CompletarDatosDelTrabajador } from '../aplicacion/casos-uso/trabajadores/completar-datos-del-trabajador.js';
import { CrearTrabajador } from '../aplicacion/casos-uso/trabajadores/crear-trabajador.js';
import { EditarTrabajador } from '../aplicacion/casos-uso/trabajadores/editar-trabajador.js';
import { EliminarTrabajador } from '../aplicacion/casos-uso/trabajadores/eliminar-trabajador.js';
import { IniciarRelacion } from '../aplicacion/casos-uso/trabajadores/iniciar-relacion.js';
import {
  ListarTrabajadores,
  ObtenerTrabajador,
} from '../aplicacion/casos-uso/trabajadores/listar-y-obtener-trabajadores.js';
import { TerminarRelacionesEnLote } from '../aplicacion/casos-uso/trabajadores/terminar-relaciones-en-lote.js';
import { TerminarRelacion } from '../aplicacion/casos-uso/trabajadores/terminar-relacion.js';
import { intercambioDeTrabajadores } from './trabajadores-excel.js';
import { AvisosDeCondicion } from '../aplicacion/avisos-de-condicion.js';
import { lectorDeCifras } from './cifras.js';
import { PreparadorDeCondicion } from '../aplicacion/preparador-de-condicion.js';
import { PuestosAplicadosControlador, rutasDePuestosAplicados } from '../http/puestos-aplicados.controlador.js';
import { TrabajadoresControlador } from '../http/trabajadores.controlador.js';
import { rutasTrabajadores } from '../http/trabajadores.rutas.js';
import {
  InscripcionEnDatosPatronales,
  RegistroDePersonasEnMediador,
} from '../infraestructura/registro-de-personas-en-mediador.js';
import { PoliticaDeTrabajadoresEnConfiguracion } from '../infraestructura/politica-de-trabajadores-en-configuracion.js';
import {
  ConsultasDeTercerosDrizzle,
  ConsultasDeUbicacionDrizzle,
} from '../infraestructura/persistencia/adaptadores-de-la-ficha.drizzle.js';
import { ConsultasDeConceptosDelPuestoDrizzle } from '../infraestructura/persistencia/consultas-de-conceptos-del-puesto.drizzle.js';
import { ConsultasDeTrabajadoresDrizzle } from '../infraestructura/persistencia/consultas-de-trabajadores.drizzle.js';
import { ConsultasPuestosDrizzle } from '../infraestructura/persistencia/consultas-puestos.drizzle.js';
import { ConsultaDeProteccionesDrizzle } from '../infraestructura/persistencia/consulta-de-protecciones.drizzle.js';
import { RegistroDeOperacionesDrizzle } from '../infraestructura/persistencia/registro-de-operaciones.drizzle.js';
import { RepositorioDeDatosPatronalesDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-patronales.drizzle.js';
import {
  RepositorioDeCondicionesDrizzle,
  RepositorioDeRelacionesDrizzle,
  RepositorioDeTrabajadoresDrizzle,
} from '../infraestructura/persistencia/repositorios-de-trabajadores.drizzle.js';
import { bloquearPersonas } from '../infraestructura/persistencia/bloquear-personas.js';
import { CorreccionDeInicioDrizzle } from '../infraestructura/persistencia/correccion-de-inicio.drizzle.js';
import { UsoDePlanillaDrizzle } from '../infraestructura/uso-de-planilla.drizzle.js';

function repositoriosYConsultas() {
  return {
    trabajadores: new RepositorioDeTrabajadoresDrizzle(),
    relaciones: new RepositorioDeRelacionesDrizzle(),
    condiciones: new RepositorioDeCondicionesDrizzle(),
    consultas: new ConsultasDeTrabajadoresDrizzle(),
    terceros: new ConsultasDeTercerosDrizzle(),
    puestos: new ConsultasPuestosDrizzle(),
    ubicacion: new ConsultasDeUbicacionDrizzle(),
  };
}

export function dependenciasDeTrabajadores() {
  const { unidadDeTrabajo, auditoria, reloj, correlativos } = dependenciasCompartidas();
  const { puestos, ubicacion, ...propias } = repositoriosYConsultas();
  const conceptos = new ConsultasDeConceptosDelPuestoDrizzle();
  const inscripcion = new InscripcionEnDatosPatronales(new RepositorioDeDatosPatronalesDrizzle());
  return {
    ...propias,
    unidadDeTrabajo,
    auditoria,
    reloj,
    correlativos,
    puestos,
    preparador: new PreparadorDeCondicion({ puestos, conceptos, ubicacion }),
    avisosDeCondicion: new AvisosDeCondicion({ cifras: lectorDeCifras, reloj, ubicacion, inscripcion }),
    uso: new UsoDePlanillaDrizzle(),
    proteccion: new ConsultaDeProteccionesDrizzle(),
    cifras: lectorDeCifras,
    politica: new PoliticaDeTrabajadoresEnConfiguracion(),
    registro: new RegistroDePersonasEnMediador(),
    operaciones: new RegistroDeOperacionesDrizzle(),
    inscripcion,
  };
}

type Dependencias = ReturnType<typeof dependenciasDeTrabajadores>;

const casosDeLaFicha = (dependencias: Dependencias) => ({
  listar: new ListarTrabajadores(dependencias),
  obtener: new ObtenerTrabajador(dependencias),
  crear: new CrearTrabajador(dependencias),
  editar: new EditarTrabajador(dependencias),
  eliminar: new EliminarTrabajador(dependencias),
  altaRapida: new AltaRapidaDeTrabajadores(dependencias),
  completar: new CompletarDatosDelTrabajador(dependencias),
  afiliacion: new CambiarAfiliacion(dependencias),
});

const casosDeLaRelacion = (dependencias: Dependencias) => ({
  terminar: new TerminarRelacion(dependencias),
  terminarEnLote: new TerminarRelacionesEnLote(dependencias),
  anularTerminacion: new AnularTerminacion(dependencias),
  reingresar: new IniciarRelacion(dependencias),
  crearCondicion: new CrearCondicion(dependencias),
  corregirCondicion: new CorregirCondicion(dependencias),
  eliminarCondicion: new EliminarCondicion(dependencias),
});

/** Raíz de composición de los trabajadores, sus relaciones y condiciones: el único lugar donde se eligen las implementaciones. */
export function rutasDeTrabajadores() {
  const dependencias = dependenciasDeTrabajadores();
  const casos = casosDeLaFicha(dependencias);
  const ficha = new TrabajadoresControlador({ ...casos, ...casosDeLaRelacion(dependencias) });
  const puestosAplicados = new PuestosAplicadosControlador({
    vigentes: new CondicionesVigentesDelPuesto(dependencias),
    aplicar: new AplicarPuestoACondiciones(dependencias),
  });
  const intercambio = intercambioDeTrabajadores(casos, dependencias);
  const contratos = new ContratosControlador({
    corregirAntiguedad: new CorregirAntiguedad(dependencias),
    corregirInicio: new CorregirFechaDeInicio({
      ...dependencias,
      correccion: new CorreccionDeInicioDrizzle(),
      bloquearPersonas,
    }),
    registrarPapeles: new RegistrarPapelesDelContrato(dependencias),
    registrarEnvioDeCondicion: new RegistrarEnvioDeCondicionADgt(dependencias),
  });
  return [
    rutasTrabajadores(ficha, intercambio),
    rutasDePuestosAplicados(puestosAplicados),
    rutasDeContratos(contratos),
  ];
}
