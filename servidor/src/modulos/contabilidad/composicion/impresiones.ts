import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularImpresion } from '../aplicacion/casos-uso/impresion/anular-impresion.js';
import {
  AbrirDocumentoDeImpresion,
  ListarImpresiones,
  ObtenerFolios,
} from '../aplicacion/casos-uso/impresion/consultar-impresiones.js';
import type { DependenciasDeImpresion } from '../aplicacion/casos-uso/impresion/dependencias-de-impresion.js';
import { GenerarCopiaDeLibro } from '../aplicacion/casos-uso/impresion/generar-copia-de-libro.js';
import { GuardarHabilitacion } from '../aplicacion/casos-uso/impresion/guardar-habilitacion.js';
import { ImprimirLibroEnDefinitivo } from '../aplicacion/casos-uso/impresion/imprimir-libro-en-definitivo.js';
import { LectorDeLibrosDeLaContabilidad } from '../aplicacion/casos-uso/impresion/lector-de-libros.js';
import { SaldoDeLaPuenteEnElMayor } from '../aplicacion/casos-uso/impresion/saldo-de-la-puente-en-el-mayor.js';
import type { DependenciasDeEstados } from '../aplicacion/casos-uso/estados/dependencias-de-estados.js';
import { VerBalanceGeneral } from '../aplicacion/casos-uso/estados/ver-balance-general.js';
import { VerCambiosEnElPatrimonio } from '../aplicacion/casos-uso/estados/ver-cambios-en-el-patrimonio.js';
import { VerEstadoDeResultados } from '../aplicacion/casos-uso/estados/ver-estado-de-resultados.js';
import { VerFlujoDeEfectivo } from '../aplicacion/casos-uso/estados/ver-flujo-de-efectivo.js';
import { VerLibroDeInventarios } from '../aplicacion/casos-uso/estados/ver-libro-de-inventarios.js';
import { VerMayor } from '../aplicacion/casos-uso/reportes/ver-mayor.js';
import { ImpresionesControlador } from '../http/impresiones.controlador.js';
import { rutasImpresiones } from '../http/impresiones.rutas.js';
import { IdentidadDeLaEmpresaEnMediador } from '../infraestructura/identidad-de-la-empresa-en-mediador.js';
import { ConfiguracionDeImpresionEnConfiguracion } from '../infraestructura/configuracion-de-impresion-en-configuracion.js';
import { ConfiguracionDeMarcoEnConfiguracion } from '../infraestructura/configuracion-de-marco-en-configuracion.js';
import { GeneradorPdfkitDeLibros } from '../infraestructura/pdf/generador-pdfkit-de-libros.js';
import { ConsultasDeEstadosDrizzle } from '../infraestructura/persistencia/consultas-de-estados.drizzle.js';
import { ConsultasDeSaldosDrizzle } from '../infraestructura/persistencia/consultas-de-saldos.drizzle.js';
import { ConsultasDelDiarioPorMesesDrizzle } from '../infraestructura/persistencia/consultas-del-diario-por-meses.drizzle.js';
import { PeriodosDelCierreDrizzle } from '../infraestructura/persistencia/periodos-del-cierre.drizzle.js';
import { RepositorioDeFoliosDrizzle } from '../infraestructura/persistencia/repositorio-de-folios.drizzle.js';
import { RepositorioDeImpresionesDrizzle } from '../infraestructura/persistencia/repositorio-de-impresiones.drizzle.js';
import { RepositorioDeMarcosDrizzle } from '../infraestructura/persistencia/repositorio-de-marcos.drizzle.js';
import { RepositorioIniciosDrizzle } from '../infraestructura/persistencia/repositorio-inicios.drizzle.js';
import { ResolutorDeEnlacesDrizzle } from '../infraestructura/persistencia/resolutor-de-enlaces.drizzle.js';

/** Uno solo para todo el proceso: dibujar bloquea, así que se hace una generación a la vez. */
const generadorDePdf = new GeneradorPdfkitDeLibros();

function lectorDeLibros(unidadDeTrabajo: DependenciasDeEstados['unidadDeTrabajo']) {
  const estados: DependenciasDeEstados = {
    unidadDeTrabajo,
    consultas: new ConsultasDeEstadosDrizzle(),
    inicios: new RepositorioIniciosDrizzle(),
    marcos: new RepositorioDeMarcosDrizzle(),
    configuracion: new ConfiguracionDeMarcoEnConfiguracion(),
  };
  return new LectorDeLibrosDeLaContabilidad({
    diario: new ConsultasDelDiarioPorMesesDrizzle(),
    mayor: new VerMayor({ unidadDeTrabajo, saldos: new ConsultasDeSaldosDrizzle() }),
    inventarios: new VerLibroDeInventarios(estados),
    balance: new VerBalanceGeneral(estados),
    resultados: new VerEstadoDeResultados(estados),
    flujo: new VerFlujoDeEfectivo(estados),
    patrimonio: new VerCambiosEnElPatrimonio(estados),
    preferencias: new ConfiguracionDeImpresionEnConfiguracion(),
  });
}

function dependenciasDeImpresion(): DependenciasDeImpresion {
  const { unidadDeTrabajo, auditoria, reloj, documentos } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    documentos,
    inicios: new RepositorioIniciosDrizzle(),
    periodos: new PeriodosDelCierreDrizzle(),
    folios: new RepositorioDeFoliosDrizzle(),
    impresiones: new RepositorioDeImpresionesDrizzle(),
    lector: lectorDeLibros(unidadDeTrabajo),
    generador: generadorDePdf,
    identidad: new IdentidadDeLaEmpresaEnMediador(),
    puente: new SaldoDeLaPuenteEnElMayor(new ResolutorDeEnlacesDrizzle(), new ConsultasDeSaldosDrizzle()),
  };
}

/** Raíz de composición de la impresión de libros: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeImpresiones() {
  const dependencias = dependenciasDeImpresion();
  return rutasImpresiones(
    new ImpresionesControlador({
      listar: new ListarImpresiones(dependencias),
      copia: new GenerarCopiaDeLibro(dependencias),
      imprimir: new ImprimirLibroEnDefinitivo(dependencias),
      abrir: new AbrirDocumentoDeImpresion(dependencias),
      anular: new AnularImpresion(dependencias),
      folios: new ObtenerFolios(dependencias),
      habilitar: new GuardarHabilitacion(dependencias),
    }),
  );
}
