import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { ListarDestinos, ObtenerDestinoSugerido } from '../aplicacion/casos-uso/documentos/consultas-del-formulario.js';
import { AnularDocumento } from '../aplicacion/casos-uso/documentos/anular-documento.js';
import { ListarDocumentos, ObtenerDocumento } from '../aplicacion/casos-uso/documentos/consultar-documentos.js';
import { CambiarMarcaDeInventario } from '../aplicacion/casos-uso/documentos/cambiar-marca-de-inventario.js';
import { EliminarDocumento } from '../aplicacion/casos-uso/documentos/eliminar-documento.js';
import { MarcarDocumentoProcesado } from '../aplicacion/casos-uso/documentos/marcar-documento-procesado.js';
import { SugerirFacturasAnteriores } from '../aplicacion/casos-uso/documentos/sugerir-facturas-anteriores.js';
import { PrevisualizarDocumento } from '../aplicacion/casos-uso/documentos/previsualizar-documento.js';
import { RegistrarDocumento } from '../aplicacion/casos-uso/documentos/registrar-documento.js';
import { DocumentosControlador } from '../http/documentos.controlador.js';
import { rutasDeDocumentos } from '../http/documentos.rutas.js';
import { CalendarioDeFeriados } from '../infraestructura/calendario-de-feriados.js';
import { ConfiguracionFiscalEnConfiguracion } from '../infraestructura/configuracion-fiscal-en-configuracion.js';
import { AvisosDeMarcaEnMediador } from '../infraestructura/avisos-de-marca-en-mediador.js';
import { ComprasPagadasEnConfiguracion } from '../infraestructura/compras-pagadas-en-configuracion.js';
import { DestinosDeDocumentosEnMediador } from '../infraestructura/destinos-de-documentos-en-mediador.js';
import { CatalogosParaDocumentosDrizzle } from '../infraestructura/persistencia/catalogos-para-documentos.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { ProveedoresParaDocumentosDrizzle } from '../infraestructura/persistencia/proveedores-para-documentos.drizzle.js';
import { ConsultasDeListaDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-lista-de-documentos.drizzle.js';
import { ConsultasDeEnterosDrizzle } from '../infraestructura/persistencia/enteros-de-retenciones.drizzle.js';
import { RetencionesDeUnDocumentoDrizzle } from '../infraestructura/persistencia/repositorio-de-retenciones.drizzle.js';
import { DteAnterioresParaSugerirDrizzle } from '../infraestructura/persistencia/dte-anteriores-para-sugerir.drizzle.js';
import { RepositorioDeFacturasAnterioresDrizzle } from '../infraestructura/persistencia/repositorio-de-facturas-anteriores.drizzle.js';
import { MarcasDeInventarioDrizzle } from '../infraestructura/persistencia/marcas-de-inventario.drizzle.js';
import { RespaldoDeRecibosDrizzle } from '../infraestructura/persistencia/respaldo-de-recibos.drizzle.js';
import { VecinosDelRespaldoEnMediador } from '../infraestructura/vecinos-del-respaldo-en-mediador.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { RepositorioDeDocumentosGuardadosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos-guardados.drizzle.js';
import { RepositorioDeDatosFiscalesDeEmpresaDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-fiscales-de-empresa.drizzle.js';
import { RepositorioDeDatosFiscalesDeProveedorDrizzle } from '../infraestructura/persistencia/repositorios-de-datos-fiscales.drizzle.js';
import { MonedasEnMediador, TiposDeCambioEnElNucleo } from '../infraestructura/monedas-en-mediador.js';
import {
  CompletadorDeDpiEnMediador,
  CompletadorDeNitEnMediador,
  DatosDeLaEmpresaEnMediador,
} from '../infraestructura/vecinos-en-mediador.js';
import { EnlaceDeLaBandeja } from '../aplicacion/casos-uso/bandeja/enlace-de-la-bandeja.js';
import { RepositorioDeDteRecibidosDrizzle } from '../infraestructura/persistencia/repositorio-de-dte-recibidos.drizzle.js';
import { InicioDeLaContabilidadEnMediador } from '../infraestructura/inicio-de-la-contabilidad-en-mediador.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { GuardiaContableDeLaBaja } from '../aplicacion/casos-uso/documentos/guardia-contable-de-la-baja.js';
import { controlDePeriodos } from './control-de-periodos.js';
import { pagosDelDocumento } from './pagos.js';
import { ListaDeComprasPagadasDrizzle } from '../infraestructura/persistencia/lista-de-compras-pagadas.drizzle.js';
import { atenderOrdenesDeDocumentos } from './ordenes-de-documentos.js';

/** Las retenciones y los enteros que miran la baja y los avisos del documento, y la bandeja de DTE que enlaza o suelta su fila. */
const vecinosDelDocumento = () => ({
  periodosContables: new PeriodosContablesEnMediador(),
  inicioDeLaContabilidad: new InicioDeLaContabilidadEnMediador(),
  ...piezasDelRespaldo(),
  facturasAnteriores: new RepositorioDeFacturasAnterioresDrizzle(),
  enteros: new ConsultasDeEnterosDrizzle(),
  retenciones: new RetencionesDeUnDocumentoDrizzle(),
  bandeja: new EnlaceDeLaBandeja(new RepositorioDeDteRecibidosDrizzle()),
  // Las monedas disponibles (Multimoneda, por el mediador) y el tipo de cambio de cada fecha (núcleo).
  monedas: new MonedasEnMediador(),
  tiposDeCambio: new TiposDeCambioEnElNucleo(),
});

/** Los destinos y el puente de inventario dependen de qué módulos tiene activos la cuenta. */
const destinosSegunLosModulos = () => {
  const modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();
  const comprasPagadas = new ComprasPagadasEnConfiguracion();
  return {
    modulosActivos,
    comprasPagadas,
    destinos: new DestinosDeDocumentosEnMediador(modulosActivos, comprasPagadas),
  };
};

/** El recibo y su factura: sus líneas y lo que hacen Inventarios, Cultivos y Ganadería con su costo. */
const piezasDelRespaldo = () => ({
  respaldos: new RespaldoDeRecibosDrizzle(),
  vecinosDelRespaldo: new VecinosDelRespaldoEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
});

const completadores = () => ({
  completadorDeNit: new CompletadorDeNitEnMediador(),
  completadorDeDpi: new CompletadorDeDpiEnMediador(),
});

/** Lo que usan el registro y las bajas de documentos; también lo usa la bandeja de DTE para confirmar con el mismo registro. */
export function dependenciasDeDocumentos() {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    publicadorEventos: compartidas.publicadorDeEventos,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    empresa: new DatosDeLaEmpresaEnMediador(),
    proveedores: new ProveedoresParaDocumentosDrizzle(),
    datosFiscalesDeEmpresa: new RepositorioDeDatosFiscalesDeEmpresaDrizzle(),
    datosFiscalesDeProveedor: new RepositorioDeDatosFiscalesDeProveedorDrizzle(),
    configuracion: new ConfiguracionFiscalEnConfiguracion(),
    calendario: new CalendarioDeFeriados(),
    catalogos: new CatalogosParaDocumentosDrizzle(),
    consultas: new ConsultasDeDocumentosDrizzle(),
    ...destinosSegunLosModulos(),
    control: controlDePeriodos(),
    repositorio: new RepositorioDeDocumentosDrizzle(),
    guardados: new RepositorioDeDocumentosGuardadosDrizzle(),
    consultasDeLista: new ConsultasDeListaDeDocumentosDrizzle(),
    ...completadores(),
    ...vecinosDelDocumento(),
    pagos: pagosDelDocumento(),
  };
}

/** Las bajas de documentos y las órdenes que los destinos y Inventarios mandan al libro (con los mismos casos de uso). */
function bajasYOrdenes(dependencias: ReturnType<typeof dependenciasDeDocumentos>) {
  const guardiaContable = new GuardiaContableDeLaBaja(new PeriodosContablesEnMediador(), dependencias.empresa);
  const bajas = { ...dependencias, repositorio: dependencias.guardados, guardiaContable };
  const anular = new AnularDocumento(bajas);
  const eliminar = new EliminarDocumento(bajas);
  atenderOrdenesDeDocumentos({
    marcarProcesado: new MarcarDocumentoProcesado(bajas),
    anular,
    eliminar,
    cambiarMarca: new CambiarMarcaDeInventario({
      ...dependencias,
      marcas: new MarcasDeInventarioDrizzle(),
      avisos: new AvisosDeMarcaEnMediador(),
    }),
  });
  return { bajas, anular, eliminar };
}

/** Raíz de composición del registro de documentos: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeDocumentosComponidas() {
  const dependencias = dependenciasDeDocumentos();
  const { bajas, anular, eliminar } = bajasYOrdenes(dependencias);
  return rutasDeDocumentos(
    new DocumentosControlador({
      previsualizar: new PrevisualizarDocumento(dependencias),
      registrar: new RegistrarDocumento(dependencias),
      destinoSugerido: new ObtenerDestinoSugerido(dependencias),
      facturasAnteriores: new SugerirFacturasAnteriores({
        ...dependencias,
        dteAnteriores: new DteAnterioresParaSugerirDrizzle(),
      }),
      destinos: new ListarDestinos(dependencias),
      listar: new ListarDocumentos({
        ...dependencias,
        consultas: dependencias.consultasDeLista,
        resumenDePagos: new ListaDeComprasPagadasDrizzle(),
      }),
      obtener: new ObtenerDocumento(bajas),
      anular,
      eliminar,
    }),
  );
}
