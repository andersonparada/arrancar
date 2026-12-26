import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import {
  BuscarFueraDeLaFecha,
  DatosParaLasAltas,
  RevisarPosiblesDuplicados,
} from '../aplicacion/casos-uso/jornadas-de-cuadrilla/datos-para-el-reparto.js';
import type { PersonaPorRevisar } from '../aplicacion/dto/datos-para-el-reparto.dto.js';
import { AltaRapidaDeTrabajadores } from '../aplicacion/casos-uso/alta-rapida/alta-rapida-de-trabajadores.js';
import { CerrarCuadrilla, ReabrirCuadrilla } from '../aplicacion/casos-uso/cuadrillas/cambiar-estado-de-cuadrilla.js';
import {
  EliminarCuadrilla,
  ListarCuadrillas,
  ObtenerCuadrilla,
} from '../aplicacion/casos-uso/cuadrillas/consultar-y-eliminar-cuadrillas.js';
import { CrearCuadrilla } from '../aplicacion/casos-uso/cuadrillas/crear-cuadrilla.js';
import { EditarCuadrilla } from '../aplicacion/casos-uso/cuadrillas/editar-cuadrilla.js';
import {
  AnularJornada,
  CorregirJornada,
} from '../aplicacion/casos-uso/jornadas-de-cuadrilla/anular-y-corregir-jornada.js';
import {
  ListarJornadas,
  ObtenerJornada,
  OpcionesParaAnotarJornada,
} from '../aplicacion/casos-uso/jornadas-de-cuadrilla/consultar-jornadas.js';
import { RegistrarJornada } from '../aplicacion/casos-uso/jornadas-de-cuadrilla/registrar-jornada.js';
import { RepartirJornada } from '../aplicacion/casos-uso/jornadas-de-cuadrilla/repartir-jornada.js';
import { SugerirPersonas } from '../aplicacion/casos-uso/jornadas-de-cuadrilla/sugerir-personas.js';
import type { CuadrillaDto, SolicitudDeCuadrilla } from '../aplicacion/dto/cuadrilla.dto.js';
import { PreparadorDeCuadrilla } from '../aplicacion/preparador-de-cuadrilla.js';
import { columnasDeCuadrillas, columnasDeCuadrillasSoloAlExportar } from '../http/cuadrillas.columnas.js';
import { CuadrillasControlador } from '../http/cuadrillas.controlador.js';
import { esquemaCuadrillaEnExcel } from '../http/cuadrillas.esquemas-http.js';
import { rutasCuadrillas } from '../http/cuadrillas.rutas.js';
import { JornadasDeCuadrillaControlador } from '../http/jornadas-de-cuadrilla.controlador.js';
import { rutasJornadasDeCuadrilla } from '../http/jornadas-de-cuadrilla.rutas.js';
import { ConsultasConceptosDrizzle } from '../infraestructura/persistencia/consultas-conceptos.drizzle.js';
import { ConsultasDeCuadrillasDrizzle } from '../infraestructura/persistencia/consultas-de-cuadrillas.drizzle.js';
import { ConsultasDeJornadasDrizzle } from '../infraestructura/persistencia/consultas-de-jornadas.drizzle.js';
import { ConsultasDeTercerosParaExcel } from '../infraestructura/persistencia/consultas-de-terceros-para-excel.drizzle.js';
import { ConsultasDeTrabajadoresParaExcel } from '../infraestructura/persistencia/consultas-de-trabajadores-para-excel.drizzle.js';
import { ConsultasDelRepartoDrizzle } from '../infraestructura/persistencia/consultas-del-reparto.drizzle.js';
import { ConsultasGruposDePagoDrizzle } from '../infraestructura/persistencia/consultas-grupos-de-pago.drizzle.js';
import { ConsultasLocalidadesParaExcel } from '../infraestructura/persistencia/consultas-localidades-para-excel.drizzle.js';
import { ConsultasPuestosDrizzle } from '../infraestructura/persistencia/consultas-puestos.drizzle.js';
import { ConsultasDeUbicacionDrizzle } from '../infraestructura/persistencia/adaptadores-de-la-ficha.drizzle.js';
import { ReferenciasDeCuadrillaDrizzle } from '../infraestructura/persistencia/referencias-de-cuadrilla.drizzle.js';
import { RegistroDeOperacionesDrizzle } from '../infraestructura/persistencia/registro-de-operaciones.drizzle.js';
import { RepositorioDeCuadrillasDrizzle } from '../infraestructura/persistencia/repositorio-de-cuadrillas.drizzle.js';
import { RepositorioDeJornadasDrizzle } from '../infraestructura/persistencia/repositorio-de-jornadas.drizzle.js';
import { RepositorioDeRepartoDrizzle } from '../infraestructura/persistencia/repositorio-de-reparto.drizzle.js';
import { ConsultasDeTrabajadoresDrizzle } from '../infraestructura/persistencia/consultas-de-trabajadores.drizzle.js';
import { JornadasAlAprobarDrizzle } from '../infraestructura/persistencia/jornadas-al-aprobar.drizzle.js';
import { PoliticaDeTrabajadoresEnConfiguracion } from '../infraestructura/politica-de-trabajadores-en-configuracion.js';
import { PoliticasDeCuadrillasEnConfiguracion } from '../infraestructura/politicas-de-cuadrillas-en-configuracion.js';
import { rutasDeHorariosCortos } from './horarios-cortos.js';
import { dependenciasDeTrabajadores } from './trabajadores.js';

function dependenciasDeCuadrillas() {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  const referencias = new ReferenciasDeCuadrillaDrizzle();
  const ubicacion = new ConsultasDeUbicacionDrizzle();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    repositorio: new RepositorioDeCuadrillasDrizzle(),
    consultas: new ConsultasDeCuadrillasDrizzle(),
    jornadas: new RepositorioDeJornadasDrizzle(),
    preparador: new PreparadorDeCuadrilla({ referencias, ubicacion, reloj }),
    politicas: new PoliticasDeCuadrillasEnConfiguracion(),
  };
}

function casosDeCuadrillas() {
  const dependencias = dependenciasDeCuadrillas();
  return {
    listar: new ListarCuadrillas(dependencias),
    obtener: new ObtenerCuadrilla(dependencias),
    crear: new CrearCuadrilla(dependencias),
    editar: new EditarCuadrilla(dependencias),
    cerrar: new CerrarCuadrilla(dependencias),
    reabrir: new ReabrirCuadrilla(dependencias),
    eliminar: new EliminarCuadrilla(dependencias),
  };
}

const opcionesDelExcel = () => ({
  localidades: opcionesDe(new ConsultasLocalidadesParaExcel(), 'nombre', 'codigo'),
  grupos: opcionesDe(new ConsultasGruposDePagoDrizzle(), 'nombre', 'codigo'),
  puestos: opcionesDe(new ConsultasPuestosDrizzle(), 'nombre'),
  trabajadores: opcionesDe(new ConsultasDeTrabajadoresParaExcel(), 'nombre', 'codigo'),
  conceptos: opcionesDe(new ConsultasConceptosDrizzle(), 'nombre', 'codigo'),
  terceros: opcionesDe(new ConsultasDeTercerosParaExcel(), 'nombre'),
});

type FilaDeExcel = CuadrillaDto & { avisosEnTexto: string; conceptoNombre: string | null };

/** El catálogo en Excel; las rutas piden `planilla.montos.ver`, así que aquí siempre se ven y se escriben. */
function intercambioDeCuadrillas(casos: ReturnType<typeof casosDeCuadrillas>) {
  const conMontos = { verMontos: true };
  const conceptos = new ConsultasConceptosDrizzle();
  return crearIntercambio<FilaDeExcel, SolicitudDeCuadrilla>({
    nombre: 'Cuadrillas',
    columnas: columnasDeCuadrillas(opcionesDelExcel()),
    columnasSoloAlExportar: columnasDeCuadrillasSoloAlExportar,
    validar: validadorDeZod(esquemaCuadrillaEnExcel),
    listar: async (operador) => {
      const lista = await casos.listar.ejecutar(operador, {}, conMontos);
      const nombres = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(
        operador,
        async () => new Map((await conceptos.listar()).map(({ id, nombre }) => [id, nombre])),
      );
      return lista.map((cuadrilla) => ({
        ...cuadrilla,
        conceptoNombre: nombres.get(cuadrilla.conceptoDeUnidadesId ?? '') ?? null,
        avisosEnTexto: cuadrilla.motivosDeIntermediario.join('; '),
      }));
    },
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud, conMontos),
  });
}

function dependenciasDeJornadas() {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    operaciones: new RegistroDeOperacionesDrizzle(),
    cuadrillas: new RepositorioDeCuadrillasDrizzle(),
    jornadas: new RepositorioDeJornadasDrizzle(),
    consultas: new ConsultasDeJornadasDrizzle(),
    reparto: new RepositorioDeRepartoDrizzle(),
    politicas: new PoliticasDeCuadrillasEnConfiguracion(),
    ubicacion: new ConsultasDeUbicacionDrizzle(),
    delReparto: new ConsultasDelRepartoDrizzle(),
    altaRapida: new AltaRapidaDeTrabajadores(dependenciasDeTrabajadores()),
    puestos: new ConsultasPuestosDrizzle(),
    visibles: new JornadasAlAprobarDrizzle(),
  };
}

function casosDeLasAltas(dependencias: ReturnType<typeof dependenciasDeJornadas>) {
  const politica = new PoliticaDeTrabajadoresEnConfiguracion();
  const trabajadores = new ConsultasDeTrabajadoresDrizzle();
  const deLasAltas = {
    ...dependencias,
    modalidadTemporal: (operador: Operador) => politica.modalidadTemporalPredeterminada(operador),
    posiblesDuplicados: (personas: PersonaPorRevisar[]) =>
      trabajadores.posiblesDuplicados(
        personas.map((persona) => ({
          nombres: persona.nombres,
          apellidos: persona.apellidos,
          sexo: persona.sexo,
          departamento: persona.vecindadDepartamentoCodigo,
          municipio: persona.vecindadMunicipioCodigo,
        })),
      ),
  };
  return {
    datosParaLasAltas: new DatosParaLasAltas(deLasAltas),
    fueraDeLaFecha: new BuscarFueraDeLaFecha(deLasAltas),
    posiblesDuplicados: new RevisarPosiblesDuplicados(deLasAltas),
  };
}

function casosDeJornadas() {
  const dependencias = dependenciasDeJornadas();
  return {
    listar: new ListarJornadas(dependencias),
    obtener: new ObtenerJornada(dependencias),
    opciones: new OpcionesParaAnotarJornada(dependencias),
    registrar: new RegistrarJornada(dependencias),
    corregir: new CorregirJornada(dependencias),
    anular: new AnularJornada(dependencias),
    repartir: new RepartirJornada(dependencias),
    sugerir: new SugerirPersonas(dependencias),
    ...casosDeLasAltas(dependencias),
  };
}

/** Raíz de composición de las cuadrillas y sus jornadas: el único lugar donde se eligen las implementaciones. */
export function rutasDeCuadrillas() {
  const casos = casosDeCuadrillas();
  return [
    rutasCuadrillas(new CuadrillasControlador(casos), intercambioDeCuadrillas(casos)),
    rutasJornadasDeCuadrilla(new JornadasDeCuadrillaControlador(casosDeJornadas())),
    rutasDeHorariosCortos(),
  ];
}
