import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { ReporteDeCompensaciones } from '../aplicacion/casos-uso/compensaciones/reporte-de-compensaciones.js';
import {
  esquemaReporteDeCompensaciones,
  type ReporteDeCompensacionesSolicitado,
} from '../http/compensaciones.esquemas-http.js';
import { excelDeReporte } from '../http/excel-de-reporte-de-cartera.js';
import { hojaDeCompensaciones } from '../http/hoja-de-compensaciones.js';
import type { ReporteDeCartera } from '../http/reportes-de-cartera.rutas.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { DependenciasDeCompensaciones } from '../aplicacion/apoyo/compensaciones/dependencias-de-compensaciones.js';
import {
  AbrirArchivoDeCompensacion,
  AdjuntarArchivoDeCompensacion,
} from '../aplicacion/casos-uso/compensaciones/archivo-de-compensacion.js';
import { AnularCompensacion } from '../aplicacion/casos-uso/compensaciones/anular-compensacion.js';
import {
  ListarCompensaciones,
  ObtenerCompensacion,
} from '../aplicacion/casos-uso/compensaciones/leer-compensaciones.js';
import { ProponerCompensacion } from '../aplicacion/casos-uso/compensaciones/proponer-compensacion.js';
import { RegistrarCompensacion } from '../aplicacion/casos-uso/compensaciones/registrar-compensacion.js';
import { CompensacionesControlador } from '../http/compensaciones.controlador.js';
import { rutasDeCompensaciones } from '../http/compensaciones.rutas.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { LibroDeVentasEnMediador } from '../infraestructura/libro-de-ventas-en-mediador.js';
import { MovimientosDeDocumentosDrizzle } from '../infraestructura/persistencia/movimientos-de-documentos.drizzle.js';
import { ConfiguracionDeCobrosEnElSistema } from '../infraestructura/entorno-y-configuracion-del-cobro.js';
import { PagosPorCompensacionEnMediador } from '../infraestructura/pagos-por-compensacion-en-mediador.js';
import { AnulacionDeCobrosDrizzle } from '../infraestructura/persistencia/anulacion-de-cobros.drizzle.js';
import { CabidaDeMovimientosDrizzle } from '../infraestructura/persistencia/cabida-de-movimientos.drizzle.js';
import { ConsultasDeCompensacionesDrizzle } from '../infraestructura/persistencia/consultas-de-compensaciones.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { PartesDeCompensacionDrizzle } from '../infraestructura/persistencia/partes-de-compensacion.drizzle.js';
import { PoliticaDelUmbralEnConfiguracion } from '../infraestructura/politica-del-umbral.js';
import { RepositorioDeCobrosDrizzle } from '../infraestructura/persistencia/repositorio-de-cobros.drizzle.js';
import { RepositorioDeCompensacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-compensaciones.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { SaldosDeCobrosDrizzle } from '../infraestructura/persistencia/saldos-de-cobros.drizzle.js';
import { RetencionesPorCobrarEnElSistema } from '../infraestructura/retenciones-por-cobrar.js';
import { guardiaDeFunciones } from './funciones.js';

function dependencias(): DependenciasDeCompensaciones {
  const { auditoria, reloj, correlativos, unidadDeTrabajo, publicadorDeEventos, documentos } =
    dependenciasCompartidas();
  return {
    guardia: guardiaDeFunciones(unidadDeTrabajo),
    auditoria,
    reloj,
    correlativos,
    archivos: documentos,
    compensaciones: new RepositorioDeCompensacionesDrizzle(),
    lecturas: new ConsultasDeCompensacionesDrizzle(),
    partes: new PartesDeCompensacionDrizzle(),
    retenciones: new RetencionesPorCobrarEnElSistema(),
    pagos: new PagosPorCompensacionEnMediador(),
    cobros: new RepositorioDeCobrosDrizzle(),
    documentos: new RepositorioDeDocumentosDrizzle(),
    consultas: new ConsultasDeDocumentosDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    cabida: new CabidaDeMovimientosDrizzle(),
    configuracion: new ConfiguracionDeCobrosEnElSistema(),
    libro: new LibroDeVentasEnMediador(),
    publicadorEventos: publicadorDeEventos,
    politicaDelUmbral: new PoliticaDelUmbralEnConfiguracion(),
  };
}

function reporteDeCompensaciones(piezas: DependenciasDeCompensaciones): ReporteDeCartera {
  const caso = new ReporteDeCompensaciones(piezas);
  return {
    ruta: 'reporte',
    fecha: 'hasta',
    filtro: esquemaReporteDeCompensaciones,
    consultar: (solicitud: FastifyRequest) =>
      caso.ejecutar(operadorDe(solicitud), solicitud.query as ReporteDeCompensacionesSolicitado),
    excel: excelDeReporte<ReporteDeCompensacionesSolicitado>('Compensaciones por período', async (operador, filtro) =>
      hojaDeCompensaciones(await caso.ejecutar(operador, filtro)),
    ),
  };
}

/** Raíz de composición de las compensaciones. */
export function rutasDeCompensacionesComponidas(): FastifyPluginAsync {
  const piezas = dependencias();
  return rutasDeCompensaciones(
    new CompensacionesControlador({
      listar: new ListarCompensaciones(piezas),
      obtener: new ObtenerCompensacion(piezas),
      proponer: new ProponerCompensacion(piezas),
      adjuntar: new AdjuntarArchivoDeCompensacion(piezas),
      abrirArchivo: new AbrirArchivoDeCompensacion(piezas),
      registrar: new RegistrarCompensacion(piezas),
      anular: new AnularCompensacion({
        ...piezas,
        saldos: new SaldosDeCobrosDrizzle(),
        anulaciones: new AnulacionDeCobrosDrizzle(),
        movimientos: new MovimientosDeDocumentosDrizzle(),
      }),
    }),
    reporteDeCompensaciones(piezas),
  );
}
