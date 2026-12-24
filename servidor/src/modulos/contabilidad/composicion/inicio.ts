import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import {
  ImportarAperturaDelContador,
  ListarLineasDeAperturaParaExcel,
} from '../aplicacion/casos-uso/apertura/apertura-del-contador-de-excel.js';
import { ArmarAperturasDelInicio } from '../aplicacion/casos-uso/inicio/armar-aperturas-del-inicio.js';
import { FijarMarcoDelEjercicio } from '../aplicacion/casos-uso/marcos/fijar-marco-del-ejercicio.js';
import { GuardarInicio } from '../aplicacion/casos-uso/inicio/guardar-inicio.js';
import { ObtenerInicio } from '../aplicacion/casos-uso/inicio/obtener-inicio.js';
import { CrearPartida } from '../aplicacion/casos-uso/partidas/crear-partida.js';
import { EditarBorrador } from '../aplicacion/casos-uso/partidas/editar-borrador.js';
import type { DependenciasDePartidas } from '../aplicacion/casos-uso/partidas/dependencias-de-partidas.js';
import type { LineaDeAperturaDelContador } from '../aplicacion/puertos/puertos-de-apertura.js';
import type { SolicitudDeLineaDeAperturaDeExcel } from '../aplicacion/dto/apertura.dto.js';
import { columnasDeLaAperturaDelContador } from '../http/inicio.columnas.js';
import { InicioControlador } from '../http/inicio.controlador.js';
import { esquemaLineaDeAperturaDeExcel } from '../http/inicio.esquemas-http.js';
import { rutasInicio } from '../http/inicio.rutas.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { ConfiguracionDePartidasEnConfiguracion } from '../infraestructura/configuracion-de-partidas-en-configuracion.js';
import { ConsultasCuentasDrizzle } from '../infraestructura/persistencia/consultas-cuentas.drizzle.js';
import { RepositorioCuentasDrizzle } from '../infraestructura/persistencia/repositorio-cuentas.drizzle.js';
import { RepositorioIniciosDrizzle } from '../infraestructura/persistencia/repositorio-inicios.drizzle.js';
import { TercerosPorNitDrizzle } from '../infraestructura/persistencia/terceros-por-nit.drizzle.js';
import { VerificadorDeAuxiliaresDrizzle } from '../infraestructura/persistencia/verificador-de-auxiliares.drizzle.js';
import { aperturasDelInicio, dependenciasDeApertura } from './apertura.js';
import { dependenciasDeMarcos } from './marcos.js';

/** Los casos de uso de las partidas que escribe el borrador de la apertura del contador al importar el Excel. */
function partidasParaImportar(apertura: ReturnType<typeof dependenciasDeApertura>) {
  const { reloj, documentos } = dependenciasCompartidas();
  const dependencias: DependenciasDePartidas = {
    ...apertura,
    reloj,
    documentos,
    auxiliares: new VerificadorDeAuxiliaresDrizzle(),
    configuracion: new ConfiguracionDePartidasEnConfiguracion(),
  };
  return { crear: new CrearPartida(dependencias), editar: new EditarBorrador(dependencias) };
}

/** Exportar e importar en Excel la partida de apertura del contador: cada fila es una línea. */
function intercambioDeLaApertura(apertura: ReturnType<typeof dependenciasDeApertura>) {
  const importar = new ImportarAperturaDelContador({
    inicios: apertura.inicios,
    consultas: apertura.consultas,
    apertura: apertura.apertura,
    ...partidasParaImportar(apertura),
  });
  const exportar = new ListarLineasDeAperturaParaExcel(apertura);
  return crearIntercambio<LineaDeAperturaDelContador, SolicitudDeLineaDeAperturaDeExcel>({
    nombre: 'Partida de apertura',
    columnas: columnasDeLaAperturaDelContador(new ConsultasCuentasDrizzle(), new TercerosPorNitDrizzle()),
    validar: validadorDeZod(esquemaLineaDeAperturaDeExcel),
    listar: (operador) => exportar.ejecutar(operador),
    crear: (operador, fila) => importar.ejecutar(operador, fila),
  });
}

/** Raíz de composición del inicio de la contabilidad y de la apertura. */
export function rutasDeInicio() {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const apertura = dependenciasDeApertura();
  const { armar, cancelar, vistaPrevia } = aperturasDelInicio(apertura);
  const dependencias = {
    unidadDeTrabajo,
    auditoria,
    repositorio: new RepositorioIniciosDrizzle(),
    cuentas: new RepositorioCuentasDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    aperturas: { armar, cancelar },
    marco: new FijarMarcoDelEjercicio(dependenciasDeMarcos()),
    hechos: apertura.hechos,
    resueltas: apertura.resueltas,
  };
  const casos = {
    obtener: new ObtenerInicio(dependencias),
    guardar: new GuardarInicio(dependencias),
    vistaPrevia,
    armarAperturas: new ArmarAperturasDelInicio(dependencias),
  };
  return rutasInicio(new InicioControlador(casos), intercambioDeLaApertura(apertura));
}
