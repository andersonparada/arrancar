import type { DependenciasCompartidas } from '../../core/compartido/aplicacion/dependencias-compartidas.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { crearLibroDeExcel } from '../../core/intercambio/contexto.js';
import { ConsultarLibro } from '../aplicacion/casos-uso/libro/consultar-libro.js';
import {
  AbrirEmisionDelLibro,
  GenerarBorradorDelLibro,
  ListarEmisionesDelLibro,
} from '../aplicacion/casos-uso/libro/consultas-de-emisiones.js';
import { CorregirUltimoFolio } from '../aplicacion/casos-uso/libro/corregir-ultimo-folio.js';
import { EmitirLibroFoliado } from '../aplicacion/casos-uso/libro/emitir-libro-foliado.js';
import { ExportarLibro } from '../aplicacion/casos-uso/libro/exportar-libro.js';
import { ResponderCifrasDeLaDeclaracion } from '../aplicacion/casos-uso/libro/responder-cifras-de-la-declaracion.js';
import { LibroControlador } from '../http/libro.controlador.js';
import { rutasDelLibro } from '../http/libro.rutas.js';
import { IdentidadDeLaEmpresaEnMediador } from '../infraestructura/identidad-de-la-empresa-en-mediador.js';
import { MesDeAplicacionEnConfiguracion } from '../infraestructura/mes-de-aplicacion-en-configuracion.js';
import { LimitesAnualesEnConfiguracion } from '../infraestructura/limites-anuales-en-configuracion.js';
import { GeneradorPdfkitDelLibro } from '../infraestructura/pdf/generador-pdfkit-del-libro.js';
import { ConsultasDelLibroDrizzle } from '../infraestructura/persistencia/consultas-del-libro.drizzle.js';
import { HistorialFiscalParaVentasDrizzle } from '../infraestructura/persistencia/historial-fiscal-para-ventas.drizzle.js';
import {
  RepositorioDeEmisionesDelLibroDrizzle,
  RepositorioDeFoliacionDrizzle,
} from '../infraestructura/persistencia/repositorio-de-emisiones-del-libro.drizzle.js';
import { DatosDeLaEmpresaEnMediador } from '../infraestructura/vecinos-en-mediador.js';

/** Uno solo para todo el proceso: dibujar bloquea, así que se hace una generación a la vez. */
const generadorDePdf = new GeneradorPdfkitDelLibro();

function dependenciasDeConsulta(compartidas: DependenciasCompartidas) {
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    consultas: new ConsultasDelLibroDrizzle(),
    identidad: new IdentidadDeLaEmpresaEnMediador(),
    historial: new HistorialFiscalParaVentasDrizzle(),
  };
}

function casosDeUsoDeFolios(compartidas: DependenciasCompartidas) {
  const folios = {
    ...dependenciasDeConsulta(compartidas),
    emisiones: new RepositorioDeEmisionesDelLibroDrizzle(),
    foliacion: new RepositorioDeFoliacionDrizzle(),
    generador: generadorDePdf,
    documentos: compartidas.documentos,
    auditoria: compartidas.auditoria,
  };
  return {
    borrador: new GenerarBorradorDelLibro(folios),
    emitir: new EmitirLibroFoliado(folios),
    emisiones: new ListarEmisionesDelLibro(folios),
    copia: new AbrirEmisionDelLibro(folios),
    corregirFolio: new CorregirUltimoFolio(folios),
  };
}

/** Libro de compras pregunta a todos las cifras de ventas al declarar; Libro de ventas responde dentro de su transacción. */
function responderLasCifras(dependencias: ReturnType<typeof dependenciasDeConsulta>): void {
  const responder = new ResponderCifrasDeLaDeclaracion({
    consultas: dependencias.consultas,
    datosDeLaEmpresa: new DatosDeLaEmpresaEnMediador(),
    mesDeAplicacion: new MesDeAplicacionEnConfiguracion(),
  });
  mediador.responder('libro-de-ventas', 'libro-de-compras.cifras_para_la_declaracion', (datos, operador) =>
    responder.ejecutar(operador, datos.periodo),
  );
}

/** Raíz de composición del libro: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeLibroComponidas() {
  const compartidas = dependenciasCompartidas();
  const dependencias = dependenciasDeConsulta(compartidas);
  responderLasCifras(dependencias);
  return rutasDelLibro(
    new LibroControlador({
      consultar: new ConsultarLibro({
        ...dependencias,
        limites: new LimitesAnualesEnConfiguracion(),
        datosDeLaEmpresa: new DatosDeLaEmpresaEnMediador(),
      }),
      exportar: new ExportarLibro({ ...dependencias, excel: crearLibroDeExcel() }),
      ...casosDeUsoDeFolios(compartidas),
    }),
  );
}
