import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { CambiarMetodoDeCosteo } from '../aplicacion/casos-uso/metodo-de-costeo/cambiar-metodo-de-costeo.js';
import { ElegirMetodoDeCosteo } from '../aplicacion/casos-uso/metodo-de-costeo/elegir-metodo-de-costeo.js';
import { ObtenerPoliticaDeCosteo } from '../aplicacion/casos-uso/metodo-de-costeo/obtener-politica-de-costeo.js';
import { sinCorrecciones } from '../aplicacion/casos-uso/ajustes/guardia-de-correcciones.js';
import {
  sinDevolucionesDeObra,
  todasLasGuardias,
} from '../aplicacion/casos-uso/movimientos/guardia-de-devoluciones-de-obra.js';
import { AnularDocumento } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import { KardexDelArticulo } from '../aplicacion/casos-uso/movimientos/kardex-del-articulo.js';
import { ListarDocumentos } from '../aplicacion/casos-uso/movimientos/listar-documentos.js';
import { ListarExistencias } from '../aplicacion/casos-uso/movimientos/listar-existencias.js';
import { ObtenerDocumento } from '../aplicacion/casos-uso/movimientos/obtener-documento.js';
import { RegistrarEntradaManual } from '../aplicacion/casos-uso/movimientos/registrar-entrada-manual.js';
import { RegistrarSalida } from '../aplicacion/casos-uso/movimientos/registrar-salida.js';
import type { DependenciasDelKardex } from '../aplicacion/kardex/dependencias-del-kardex.js';
import { MovimientosControlador } from '../http/movimientos.controlador.js';
import { rutasMovimientos } from '../http/movimientos.rutas.js';
import {
  CargaInicialEnMediador,
  LibroDeComprasEnModulosActivos,
  MetodoInicialEnConfiguracion,
  PoliticasDeObraEnConfiguracion,
} from '../infraestructura/entorno-del-kardex.js';
import { ActivosFijosEnMediador } from '../infraestructura/activos-fijos-en-mediador.js';
import { PoliticaContableEnMediador } from '../infraestructura/politica-contable-en-mediador.js';
import { EntradasSinFacturaDrizzle } from '../infraestructura/persistencia/entradas-sin-factura.drizzle.js';
import { AlmacenDelKardexDrizzle } from '../infraestructura/persistencia/almacen-del-kardex.drizzle.js';
import { CatalogosDelKardexDrizzle } from '../infraestructura/persistencia/catalogos-del-kardex.drizzle.js';
import { ConsultasDeCorreccionesDrizzle } from '../infraestructura/persistencia/consultas-de-correcciones.drizzle.js';
import { ConsultasDeObraDrizzle } from '../infraestructura/persistencia/consultas-de-obra.drizzle.js';
import { ConsultasDelKardexDrizzle } from '../infraestructura/persistencia/consultas-del-kardex.drizzle.js';
import { BodegasEnConteoEnLaBase } from '../infraestructura/persistencia/bodegas-en-conteo.drizzle.js';
import { MesesCerradosEnLaBase } from '../infraestructura/persistencia/meses-cerrados.drizzle.js';
import { ExistenciasPorBodegaDrizzle } from '../infraestructura/persistencia/existencias-por-bodega.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { RepositorioDeMetodosDrizzle } from '../infraestructura/persistencia/repositorio-de-metodos.drizzle.js';

export function dependenciasDelKardex(): DependenciasDelKardex {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    correlativos: compartidas.correlativos,
    // Dentro de la transacción: así Cultivos y los demás reciben `costo_recalculado` sin perderlo.
    publicadorEventos: compartidas.publicadorDeEventos,
    reloj: compartidas.reloj,
    almacen: new AlmacenDelKardexDrizzle(),
    documentos: new RepositorioDeDocumentosDrizzle(),
    existencias: new ExistenciasPorBodegaDrizzle(),
    metodos: new RepositorioDeMetodosDrizzle(),
    catalogos: new CatalogosDelKardexDrizzle(),
    consultas: new ConsultasDelKardexDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    cierres: new MesesCerradosEnLaBase(),
    periodosContables: new PeriodosContablesEnMediador(),
    conteoEnCurso: new BodegasEnConteoEnLaBase(),
    metodoInicial: new MetodoInicialEnConfiguracion(),
    libroDeCompras: new LibroDeComprasEnModulosActivos(),
    politicasDeObra: new PoliticasDeObraEnConfiguracion(),
    activosFijos: new ActivosFijosEnMediador(),
    politicaContable: new PoliticaContableEnMediador(),
  };
}

/** Raíz de composición del kardex: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeMovimientos() {
  const dependencias = dependenciasDelKardex();
  return rutasMovimientos(
    new MovimientosControlador({
      registrarEntrada: new RegistrarEntradaManual(dependencias, new EntradasSinFacturaDrizzle()),
      registrarSalida: new RegistrarSalida(dependencias),
      anularEntrada: new AnularDocumento(dependencias, 'entrada_manual'),
      anularSalida: new AnularDocumento(
        dependencias,
        'salida_por_consumo',
        todasLasGuardias(
          sinDevolucionesDeObra(new ConsultasDeObraDrizzle()),
          sinCorrecciones(new ConsultasDeCorreccionesDrizzle()),
        ),
      ),
      listarDocumentos: new ListarDocumentos(dependencias),
      obtenerDocumento: new ObtenerDocumento(dependencias),
      listarExistencias: new ListarExistencias(dependencias),
      kardex: new KardexDelArticulo(dependencias),
      obtenerPolitica: new ObtenerPoliticaDeCosteo(dependencias),
      elegirMetodo: new ElegirMetodoDeCosteo(dependencias),
      cambiarMetodo: new CambiarMetodoDeCosteo(dependencias),
    }),
  );
}
