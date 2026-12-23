import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { DependenciasDeRetenciones } from '../aplicacion/casos-uso/retenciones/dependencias-de-retenciones.js';
import { RetencionesAlRegistrar } from '../aplicacion/casos-uso/retenciones/retenciones-al-registrar.js';
import { RetencionesDeLasBajas } from '../aplicacion/casos-uso/retenciones/retenciones-de-las-bajas.js';
import { ConfiguracionDeRetencionesEnConfiguracion } from '../infraestructura/configuracion-de-retenciones-en-configuracion.js';
import { CatalogosParaDocumentosDrizzle } from '../infraestructura/persistencia/catalogos-para-documentos.drizzle.js';
import { ConsultasDeRetencionesDrizzle } from '../infraestructura/persistencia/consultas-de-retenciones.drizzle.js';
import { ControlDePeriodosParaVentasDrizzle } from '../infraestructura/persistencia/control-de-periodos-para-ventas.drizzle.js';
import { HistorialFiscalParaVentasDrizzle } from '../infraestructura/persistencia/historial-fiscal-para-ventas.drizzle.js';
import { RepositorioDeConstanciasDrizzle } from '../infraestructura/persistencia/repositorio-de-constancias.drizzle.js';
import { RepositorioDeDatosFiscalesDeClienteDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-fiscales-de-cliente.drizzle.js';
import { RepositorioDeDocumentosDeVentaDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos-de-venta.drizzle.js';
import { RepositorioSinCarteraDrizzle } from '../infraestructura/persistencia/repositorio-sin-cartera.drizzle.js';
import { RepositorioDeRetencionesDrizzle } from '../infraestructura/persistencia/repositorio-de-retenciones.drizzle.js';
import { MesDeAplicacionEnConfiguracion } from '../infraestructura/mes-de-aplicacion-en-configuracion.js';
import { DatosDeLaEmpresaEnMediador, DestinosDeVentaEnMediador } from '../infraestructura/vecinos-en-mediador.js';

/** Las implementaciones concretas de lo que usan las retenciones y las constancias: se eligen aquí y en ningún otro lado. */
export function dependenciasDeRetenciones(): DependenciasDeRetenciones {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    documentos: compartidas.documentos,
    repositorio: new RepositorioDeDocumentosDeVentaDrizzle(),
    retenciones: new RepositorioDeRetencionesDrizzle(),
    constancias: new RepositorioDeConstanciasDrizzle(),
    consultas: new ConsultasDeRetencionesDrizzle(),
    catalogos: new CatalogosParaDocumentosDrizzle(),
    historial: new HistorialFiscalParaVentasDrizzle(),
    control: new ControlDePeriodosParaVentasDrizzle(),
    sinCartera: new RepositorioSinCarteraDrizzle(),
    destinos: new DestinosDeVentaEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
    datosDeLaEmpresa: new DatosDeLaEmpresaEnMediador(),
    mesDeAplicacion: new MesDeAplicacionEnConfiguracion(),
  };
}

/** Lo que el registro y las bajas de documentos necesitan de las retenciones. */
export function retencionesDeLosDocumentos(dependencias: DependenciasDeRetenciones) {
  const { retenciones, constancias, repositorio, auditoria, control, sinCartera } = dependencias;
  return {
    retencionesAlRegistrar: new RetencionesAlRegistrar({
      datosFiscales: new RepositorioDeDatosFiscalesDeClienteDrizzle(),
      configuracionDeRetenciones: new ConfiguracionDeRetencionesEnConfiguracion(),
      retenciones,
      constancias,
    }),
    retencionesDeLasBajas: new RetencionesDeLasBajas({
      retenciones,
      constancias,
      repositorio,
      auditoria,
      control,
      sinCartera,
    }),
  };
}
