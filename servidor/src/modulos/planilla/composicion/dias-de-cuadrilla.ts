import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AltaRapidaDeTrabajadores } from '../aplicacion/casos-uso/alta-rapida/alta-rapida-de-trabajadores.js';
import { SembrarConceptosDeLey } from '../aplicacion/casos-uso/conceptos/sembrar-conceptos-de-ley.js';
import * as apoyo from '../aplicacion/casos-uso/dias-de-cuadrilla/apoyo-de-la-pantalla.js';
import * as altas from '../aplicacion/casos-uso/dias-de-cuadrilla/altas-de-apoyo.js';
import { VerDiasPorAnotar } from '../aplicacion/casos-uso/dias-de-cuadrilla/ver-dias-por-anotar.js';
import { diasSinAnotar } from './dias-sin-anotar.js';
import { AnularDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/anular-dia.js';
import { CorregirDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/corregir-dia.js';
import type { DependenciasDeAtencion } from '../aplicacion/casos-uso/dias-de-cuadrilla/dependencias-de-dias.js';
import { AtenderRevisionDelDia } from '../aplicacion/casos-uso/dias-de-cuadrilla/atender-revision.js';
import { ListarPendientesDeDias } from '../aplicacion/casos-uso/dias-de-cuadrilla/listar-pendientes.js';
import { ListarFaltasPorClasificar } from '../aplicacion/casos-uso/dias-de-cuadrilla/listar-faltas.js';
import type { ConsultasDeFaltas } from '../aplicacion/puertos/puertos-de-faltas.js';
import { FaltasPorClasificarDrizzle } from '../infraestructura/persistencia/faltas-por-clasificar.drizzle.js';
import { MarcarSinTrabajo } from '../aplicacion/casos-uso/dias-de-cuadrilla/marcar-sin-trabajo.js';
import { MinimosDeLaLey } from '../aplicacion/minimos-de-labores.js';
import type { ConsultasDePendientes } from '../aplicacion/puertos/puertos-de-atencion.js';
import type { PoliticasDeLaPlanilla } from '../aplicacion/puertos/puertos-de-calculo.js';
import { AtencionDeDiasDrizzle } from '../infraestructura/persistencia/atencion-de-dias.drizzle.js';
import { ConsultasDePendientesDrizzle } from '../infraestructura/persistencia/consultas-de-pendientes.drizzle.js';
import { ConsultasDeNovedadesDrizzle } from '../infraestructura/persistencia/consultas-de-novedades.drizzle.js';
import { RepositorioDeDatosPatronalesDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-patronales.drizzle.js';
import { ObtenerDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/ver-el-dia.js';
import * as borradores from '../aplicacion/casos-uso/dias-de-cuadrilla/borradores.js';
import { GuardarDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/guardar-dia.js';
import { PrepararDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/preparar-dia.js';
import type { PersonaPorRevisar } from '../aplicacion/dto/datos-para-el-reparto.dto.js';
import { DiasDeCuadrillaControlador } from '../http/dias-de-cuadrilla.controlador.js';
import { rutasDiasDeCuadrilla } from '../http/dias-de-cuadrilla.rutas.js';
import { ConsultasDeUbicacionDrizzle } from '../infraestructura/persistencia/adaptadores-de-la-ficha.drizzle.js';
import { CorreccionDeDiasDrizzle } from '../infraestructura/persistencia/correccion-de-dias.drizzle.js';
import { ConsultasDeDiasDrizzle } from '../infraestructura/persistencia/consultas-de-dias.drizzle.js';
import { ConsultasDeJornadasDrizzle } from '../infraestructura/persistencia/consultas-de-jornadas.drizzle.js';
import { ConsultasDeLaPropuestaDrizzle } from '../infraestructura/persistencia/consultas-de-la-propuesta.drizzle.js';
import { ConsultasDeTrabajadoresDrizzle } from '../infraestructura/persistencia/consultas-de-trabajadores.drizzle.js';
import { ConsultasDelRepartoDrizzle } from '../infraestructura/persistencia/consultas-del-reparto.drizzle.js';
import { ConsultasPuestosDrizzle } from '../infraestructura/persistencia/consultas-puestos.drizzle.js';
import { JornadasAlAprobarDrizzle } from '../infraestructura/persistencia/jornadas-al-aprobar.drizzle.js';
import { LectorDeFiestasDrizzle } from '../infraestructura/persistencia/lector-de-fiestas.drizzle.js';
import { RegistroDeOperacionesDrizzle } from '../infraestructura/persistencia/registro-de-operaciones.drizzle.js';
import { RepositorioConceptosDrizzle } from '../infraestructura/persistencia/repositorio-conceptos.drizzle.js';
import { RepositorioDeBorradoresDrizzle } from '../infraestructura/persistencia/repositorio-de-borradores.drizzle.js';
import { RepositorioDeCuadrillasDrizzle } from '../infraestructura/persistencia/repositorio-de-cuadrillas.drizzle.js';
import { RepositorioDeDiasDrizzle } from '../infraestructura/persistencia/repositorio-de-dias.drizzle.js';
import { RepositorioDeNovedadesDrizzle } from '../infraestructura/persistencia/repositorio-de-novedades.drizzle.js';
import { RepositorioDePreciosDeLaborDrizzle } from '../infraestructura/persistencia/repositorio-de-precios-de-labor.drizzle.js';
import { LaboresEnCultivosPorMediador } from '../infraestructura/labores-en-cultivos-por-mediador.js';
import { PoliticasDelDiaCortoEnConfiguracion } from '../infraestructura/politicas-del-dia-corto-en-configuracion.js';
import { RepositorioDeHorariosCortosDrizzle } from '../infraestructura/persistencia/repositorio-de-horarios-cortos.drizzle.js';
import { PoliticasDeLaPlanillaEnConfiguracion } from '../infraestructura/politicas-de-la-planilla-en-configuracion.js';
import { PoliticaDeTrabajadoresEnConfiguracion } from '../infraestructura/politica-de-trabajadores-en-configuracion.js';
import { PoliticasDeCuadrillasEnConfiguracion } from '../infraestructura/politicas-de-cuadrillas-en-configuracion.js';
import { ReglasDelEstimadoEnConfiguracion } from '../infraestructura/reglas-del-estimado-en-configuracion.js';
import { calendarioLaboralDePlanilla, lectorDeCifras } from './cifras.js';
import { recalculoDeEstimados } from './costo-estimado.js';
import { descansosDeLaPersona } from './descansos.js';
import { dependenciasDeTrabajadores } from './trabajadores.js';

/** Lo que hace falta para dar de alta desde el día, con las piezas de PL-CU. */
function dependenciasDeLasAltas() {
  return {
    delReparto: new ConsultasDelRepartoDrizzle(),
    altaRapida: new AltaRapidaDeTrabajadores(dependenciasDeTrabajadores()),
    puestos: new ConsultasPuestosDrizzle(),
    visibles: new JornadasAlAprobarDrizzle(),
  };
}

type Dependencias = altas.DependenciasDeApoyo &
  DependenciasDeAtencion & {
    pendientesDeDias: ConsultasDePendientes;
    aprobacion: PoliticasDeLaPlanilla;
    faltas: ConsultasDeFaltas;
  };

/** Lo que la oficina usa para atender lo que el día dejó esperando. */
function dependenciasDeLaOficina() {
  return {
    atencion: new AtencionDeDiasDrizzle(),
    faltas: new FaltasPorClasificarDrizzle(),
    pendientesDeDias: new ConsultasDePendientesDrizzle(),
    aprobacion: new PoliticasDeLaPlanillaEnConfiguracion(),
    conceptos: new ConsultasDeNovedadesDrizzle(),
    estimados: recalculoDeEstimados(),
    descansos: descansosDeLaPersona(),
  };
}

function dependenciasDeDias(): Dependencias {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  const politica = new PoliticaDeTrabajadoresEnConfiguracion();
  return {
    ...dependenciasDeLasAltas(),
    ...repositoriosDelDia(),
    ...dependenciasDeLaOficina(),
    correccion: new CorreccionDeDiasDrizzle(),
    cultivos: new LaboresEnCultivosPorMediador(),
    delDiaCorto: new PoliticasDelDiaCortoEnConfiguracion(),
    minimos: new MinimosDeLaLey(lectorDeCifras, new RepositorioDeDatosPatronalesDrizzle()),
    estimado: new ReglasDelEstimadoEnConfiguracion(),
    unidadDeTrabajo,
    auditoria,
    reloj,
    politicas: new PoliticasDeCuadrillasEnConfiguracion(),
    cifras: lectorDeCifras,
    calendario: calendarioLaboralDePlanilla,
    sembrar: new SembrarConceptosDeLey(new RepositorioConceptosDrizzle()),
    modalidadTemporal: (operador: Operador) => politica.modalidadTemporalPredeterminada(operador),
    posiblesDuplicados,
  };
}

function posiblesDuplicados(personas: PersonaPorRevisar[]): Promise<boolean[]> {
  return new ConsultasDeTrabajadoresDrizzle().posiblesDuplicados(
    personas.map((persona) => ({
      nombres: persona.nombres,
      apellidos: persona.apellidos,
      sexo: persona.sexo,
      departamento: persona.vecindadDepartamentoCodigo,
      municipio: persona.vecindadMunicipioCodigo,
    })),
  );
}

function repositoriosDelDia() {
  return {
    operaciones: new RegistroDeOperacionesDrizzle(),
    cuadrillas: new RepositorioDeCuadrillasDrizzle(),
    ubicacion: new ConsultasDeUbicacionDrizzle(),
    jornadas: new ConsultasDeJornadasDrizzle(),
    dias: new RepositorioDeDiasDrizzle(),
    consultas: new ConsultasDeDiasDrizzle(),
    propuesta: new ConsultasDeLaPropuestaDrizzle(),
    precios: new RepositorioDePreciosDeLaborDrizzle(),
    novedades: new RepositorioDeNovedadesDrizzle(),
    borradores: new RepositorioDeBorradoresDrizzle(),
    fiestas: new LectorDeFiestasDrizzle(),
    horarios: new RepositorioDeHorariosCortosDrizzle(),
  };
}

function casosDeLosDias(dependencias: Dependencias) {
  return {
    atender: new AtenderRevisionDelDia(dependencias),
    sinTrabajo: new MarcarSinTrabajo(dependencias),
    pendientes: new ListarPendientesDeDias(dependencias),
    faltas: new ListarFaltasPorClasificar(dependencias),
    obtener: new ObtenerDiaDeCuadrilla(dependencias),
    corregir: new CorregirDiaDeCuadrilla(dependencias),
    anular: new AnularDiaDeCuadrilla(dependencias),
    preparar: new PrepararDiaDeCuadrilla(dependencias),
    guardar: new GuardarDiaDeCuadrilla(dependencias),
    cuadrillas: new apoyo.ListarCuadrillasDelDia(dependencias),
    asuetos: new apoyo.ListarAsuetosDeLaSemana(dependencias),
    sinAnotar: diasPorAnotar(dependencias),
    personas: new apoyo.BuscarPersonasDelDia(dependencias),
    guardarBorrador: new borradores.GuardarBorradorDelDia(dependencias),
    descartarBorrador: new borradores.DescartarBorradorDelDia(dependencias),
    datosParaLasAltas: new altas.DatosParaLasAltasDelDia(dependencias),
    fueraDelDia: new altas.BuscarFueraDelDia(dependencias),
    posiblesDuplicados: new altas.RevisarDuplicadosDelDia(dependencias),
  };
}

function diasPorAnotar({ unidadDeTrabajo, reloj, aprobacion }: Dependencias) {
  return new VerDiasPorAnotar({ unidadDeTrabajo, reloj, politicas: aprobacion, ...diasSinAnotar() });
}

/** Raíz de composición de El día de la cuadrilla. */
export function rutasDeDias() {
  return rutasDiasDeCuadrilla(new DiasDeCuadrillaControlador(casosDeLosDias(dependenciasDeDias())));
}
