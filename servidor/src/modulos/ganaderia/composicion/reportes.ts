import type { FastifyPluginAsync } from 'fastify';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/empresas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { RevisarCierreDeCargaEnGanaderia } from '../aplicacion/casos-uso/cierre-de-carga/revisar-cierre-de-carga-en-ganaderia.js';
import {
  ListarConteos,
  ListarFaltantesDelConteo,
  ObtenerConteo,
} from '../aplicacion/casos-uso/conteos/consultar-conteos.js';
import { ConsultarBalanceDeLeche } from '../aplicacion/casos-uso/leche/consultar-leche.js';
import { BajasConSoporteReporte } from '../aplicacion/casos-uso/reportes/bajas-con-soporte.js';
import { CargaAnimalReporte } from '../aplicacion/casos-uso/reportes/carga-animal.js';
import { ComprasYVentasReporte } from '../aplicacion/casos-uso/reportes/compras-y-ventas.js';
import { ConteoContraElSistemaReporte } from '../aplicacion/casos-uso/reportes/conteo-contra-el-sistema.js';
import type {
  DependenciasDeReportes,
  ReporteDeGanaderia,
} from '../aplicacion/casos-uso/reportes/dependencias-de-reportes.js';
import { ExistenciasDelHatoReporte } from '../aplicacion/casos-uso/reportes/existencias-del-hato.js';
import { GanadoAjenoReporte } from '../aplicacion/casos-uso/reportes/ganado-ajeno.js';
import { GananciaDePesoReporte } from '../aplicacion/casos-uso/reportes/ganancia-de-peso.js';
import { GuiasDeMovilizacionReporte } from '../aplicacion/casos-uso/reportes/guias-de-movilizacion.js';
import { IndicadoresReproductivosReporte } from '../aplicacion/casos-uso/reportes/indicadores-reproductivos.js';
import { KardexDelAnimalReporte } from '../aplicacion/casos-uso/reportes/kardex-del-animal.js';
import { MortalidadReporte } from '../aplicacion/casos-uso/reportes/mortalidad.js';
import { MovimientoDelHatoReporte } from '../aplicacion/casos-uso/reportes/movimiento-del-hato.js';
import { RetirosVigentesReporte } from '../aplicacion/casos-uso/reportes/retiros-vigentes.js';
import { excelDelHato } from '../http/reportes-del-hato.columnas.js';
import { excelDeOperacion } from '../http/reportes-de-operacion.columnas.js';
import type { ExcelDeReporte, FilaPlana } from '../http/excel-de-reportes.js';
import { ReportesControlador } from '../http/reportes.controlador.js';
import { rutasReportes, type ExcelDeReportes } from '../http/reportes.rutas.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import { CabezasDelHatoDrizzle } from '../infraestructura/persistencia/cabezas-del-hato.drizzle.js';
import { ConsultasAnimalesDrizzle } from '../infraestructura/persistencia/consultas-animales.drizzle.js';
import { ConsultasAplicacionesDrizzle } from '../infraestructura/persistencia/consultas-aplicaciones.drizzle.js';
import { ConsultasBajasDrizzle } from '../infraestructura/persistencia/consultas-de-bajas.drizzle.js';
import { ConsultasComprasDrizzle } from '../infraestructura/persistencia/consultas-de-compras.drizzle.js';
import { ConsultasDeLecheDrizzle } from '../infraestructura/persistencia/consultas-de-leche.drizzle.js';
import { ConsultasDeReportesDrizzle } from '../infraestructura/persistencia/consultas-de-reportes.drizzle.js';
import {
  ConsultasDeDiagnosticosDrizzle,
  ConsultasDePartosDrizzle,
  ConsultasDeServiciosDrizzle,
} from '../infraestructura/persistencia/consultas-de-reproduccion.drizzle.js';
import { ConsultasVentasDrizzle } from '../infraestructura/persistencia/consultas-de-ventas.drizzle.js';
import { ConsultasLotesDrizzle } from '../infraestructura/persistencia/consultas-lotes.drizzle.js';
import { ConsultasPesajesDrizzle } from '../infraestructura/persistencia/consultas-pesajes.drizzle.js';
import { ConsultasPotrerosDrizzle } from '../infraestructura/persistencia/consultas-potreros.drizzle.js';
import { ConsultasTrasladosDrizzle } from '../infraestructura/persistencia/consultas-traslados.drizzle.js';
import { DocumentosDeRespaldoDrizzle } from '../infraestructura/persistencia/documentos-de-respaldo.drizzle.js';
import { LecturasDeCierreDeCargaDrizzle } from '../infraestructura/persistencia/lecturas-de-cierre-de-carga.drizzle.js';
import { PesosRecientesDrizzle } from '../infraestructura/persistencia/pesos-recientes.drizzle.js';
import { LocalidadesVisiblesDrizzle } from '../infraestructura/persistencia/referencias-de-establecimientos.drizzle.js';
import { RegimenDeLaEmpresaEnMediador } from '../infraestructura/referencias-de-leche-en-el-sistema.js';
import { dependenciasDeConteos } from './conteos.js';

const noSeImporta = () => {
  throw new Error('Los reportes no se importan.');
};

/** El Excel de un reporte: el mismo caso de uso que la pantalla, con su filtro, aplanado en filas. */
function excelDe<Filtro, Datos>(excel: ExcelDeReporte<Datos>, reporte: ReporteDeGanaderia<Filtro, Datos>) {
  return crearIntercambio<FilaPlana, never, Filtro>({
    nombre: excel.nombre,
    columnas: excel.columnas,
    validar: () => ({ errores: [] }),
    listar: async (operador, filtro) => excel.filas(await reporte.ejecutar(operador, filtro as Filtro)),
    soloExportar: true,
    crear: noSeImporta,
  });
}

function dependenciasDeReportes(): DependenciasDeReportes {
  const { unidadDeTrabajo, reloj } = dependenciasCompartidas();
  return {
    ...{ unidadDeTrabajo, reloj, hato: new CabezasDelHatoDrizzle(), localidades: new LocalidadesVisiblesDrizzle() },
    ...{ consultas: new ConsultasDeReportesDrizzle(), aplicaciones: new ConsultasAplicacionesDrizzle() },
    ...{
      compras: new ConsultasComprasDrizzle(),
      ventas: new ConsultasVentasDrizzle(),
      bajas: new ConsultasBajasDrizzle(),
    },
    ...{ traslados: new ConsultasTrasladosDrizzle(), potreros: new ConsultasPotrerosDrizzle() },
    ...{ lotes: new ConsultasLotesDrizzle(), pesos: new PesosRecientesDrizzle() },
    ...{ configuracion: new ConfiguracionDeGanaderiaEnConfiguracion(), regimen: new RegimenDeLaEmpresaEnMediador() },
    ...{ animales: new ConsultasAnimalesDrizzle(), pesajes: new ConsultasPesajesDrizzle() },
    ...{ servicios: new ConsultasDeServiciosDrizzle(), diagnosticos: new ConsultasDeDiagnosticosDrizzle() },
    ...{ partos: new ConsultasDePartosDrizzle(), documentos: new DocumentosDeRespaldoDrizzle() },
    permisos: new PermisosDelOperadorEnAutorizacion(permisosDeUsuario),
  };
}

/** Los casos de uso del conteo que el reporte «Conteo contra el sistema» llama (cada uno abre su transacción). */
function lecturasDeConteos() {
  const conteos = dependenciasDeConteos();
  return {
    listar: new ListarConteos(conteos),
    obtener: new ObtenerConteo(conteos),
    faltantes: new ListarFaltantesDelConteo(conteos),
  };
}

function casosDeUso(d: DependenciasDeReportes) {
  return {
    movimientoDelHato: new MovimientoDelHatoReporte(d),
    existencias: new ExistenciasDelHatoReporte(d),
    kardex: new KardexDelAnimalReporte(d),
    conteo: new ConteoContraElSistemaReporte(lecturasDeConteos(), d.permisos),
    mortalidad: new MortalidadReporte(d),
    cargaAnimal: new CargaAnimalReporte(d),
    ganadoAjeno: new GanadoAjenoReporte(d),
    gananciaDePeso: new GananciaDePesoReporte(d),
    indicadores: new IndicadoresReproductivosReporte(d),
    guias: new GuiasDeMovilizacionReporte(d),
    comprasYVentas: new ComprasYVentasReporte(d),
    bajas: new BajasConSoporteReporte(d),
    retiros: new RetirosVigentesReporte(d),
    balanceDeLeche: new ConsultarBalanceDeLeche({
      unidadDeTrabajo: d.unidadDeTrabajo,
      consultas: new ConsultasDeLecheDrizzle(),
    }),
  };
}

function excelDeReportes(c: ReturnType<typeof casosDeUso>): ExcelDeReportes {
  return {
    movimientoDelHato: excelDe(excelDelHato.movimiento, c.movimientoDelHato),
    existencias: excelDe(excelDelHato.existencias, c.existencias),
    kardex: excelDe(excelDeOperacion.kardex, c.kardex),
    conteo: excelDe(excelDelHato.conteo, c.conteo),
    mortalidad: excelDe(excelDelHato.mortalidad, c.mortalidad),
    cargaAnimal: excelDe(excelDelHato.carga, c.cargaAnimal),
    ganadoAjeno: excelDe(excelDelHato.ajeno, c.ganadoAjeno),
    gananciaDePeso: excelDe(excelDeOperacion.ganancia, c.gananciaDePeso),
    indicadores: excelDe(excelDeOperacion.indicadores, c.indicadores),
    guias: excelDe(excelDeOperacion.guias, c.guias),
    comprasYVentas: excelDe(excelDeOperacion.compras, c.comprasYVentas),
    bajas: excelDe(excelDeOperacion.bajas, c.bajas),
    retiros: excelDe(excelDeOperacion.retiros, c.retiros),
    balanceDeLeche: excelDe(excelDeOperacion.leche, c.balanceDeLeche),
  };
}

/** Ganadería responde la revisión que Empresas pide antes de cerrar la carga inicial (§8): no lleva saldos, solo avisos. */
function responderLaRevisionDelCierre(d: DependenciasDeReportes): void {
  const revision = new RevisarCierreDeCargaEnGanaderia({
    unidadDeTrabajo: d.unidadDeTrabajo,
    hato: d.hato,
    lecturas: new LecturasDeCierreDeCargaDrizzle(),
    configuracion: d.configuracion,
    localidades: d.localidades,
  });
  mediador.responder('ganaderia', 'empresas.revisar_cierre_de_carga', (datos, operador) =>
    revision.ejecutar(operador, datos),
  );
}

/** Raíz de composición de los reportes de Ganadería (§13): el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeReportes(): FastifyPluginAsync {
  const dependencias = dependenciasDeReportes();
  responderLaRevisionDelCierre(dependencias);
  const casos = casosDeUso(dependencias);
  return rutasReportes(new ReportesControlador(casos), excelDeReportes(casos));
}
