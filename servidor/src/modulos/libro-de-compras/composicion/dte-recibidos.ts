import { RepositorioDeFacturasAnterioresDrizzle } from '../infraestructura/persistencia/repositorio-de-facturas-anteriores.drizzle.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { crearLectorDeFilas } from '../../core/intercambio/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { interpretarErrorDePostgres } from '../../core/compartido/infraestructura/errores-de-postgres.js';
import { ArmadorDeSolicitudDelDte } from '../aplicacion/casos-uso/bandeja/armador-de-solicitud-del-dte.js';
import { ConciliarPeriodo } from '../aplicacion/casos-uso/bandeja/conciliar-periodo.js';
import { CompletarDteRecibidos } from '../aplicacion/casos-uso/bandeja/completar-dte-recibidos.js';
import { ConfirmadorDeFila } from '../aplicacion/casos-uso/bandeja/confirmador-de-fila.js';
import { ConfirmarDteRecibidos } from '../aplicacion/casos-uso/bandeja/confirmar-dte-recibidos.js';
import {
  DescartarDteRecibidos,
  RestaurarDteRecibido,
} from '../aplicacion/casos-uso/bandeja/descartar-y-restaurar-dte-recibidos.js';
import { ImportarDteRecibidos } from '../aplicacion/casos-uso/bandeja/importar-dte-recibidos.js';
import { ListarDteRecibidos } from '../aplicacion/casos-uso/bandeja/listar-dte-recibidos.js';
import { ObtenerSolicitudDeDte } from '../aplicacion/casos-uso/bandeja/obtener-solicitud-de-dte.js';
import { ProponedorDeDte } from '../aplicacion/casos-uso/bandeja/proponedor-de-dte.js';
import { ProveedorDeLaFila } from '../aplicacion/casos-uso/bandeja/proveedor-de-la-fila.js';
import { RevisorDePagoDeLaFila } from '../aplicacion/casos-uso/bandeja/revisor-de-pago-de-la-fila.js';
import { VistaPreviaDeDteRecibidos } from '../aplicacion/casos-uso/bandeja/vista-previa-de-dte-recibidos.js';
import { GuardiaDelPeriodo } from '../aplicacion/casos-uso/documentos/guardia-del-periodo.js';
import { PrevisualizarDocumento } from '../aplicacion/casos-uso/documentos/previsualizar-documento.js';
import { RegistrarDocumento } from '../aplicacion/casos-uso/documentos/registrar-documento.js';
import { DteRecibidosControlador } from '../http/dte-recibidos.controlador.js';
import { rutasDeDteRecibidos } from '../http/dte-recibidos.rutas.js';
import { AutorizacionesRegistradasFueraDrizzle } from '../infraestructura/persistencia/autorizaciones-registradas-fuera.drizzle.js';
import { ConsultasDeConciliacionDrizzle } from '../infraestructura/persistencia/consultas-de-conciliacion.drizzle.js';
import { ConsultasDeLaBandejaDrizzle } from '../infraestructura/persistencia/consultas-de-la-bandeja.drizzle.js';
import { RepositorioDeDteRecibidosDrizzle } from '../infraestructura/persistencia/repositorio-de-dte-recibidos.drizzle.js';
import { RepositorioDeLotesDeDteDrizzle } from '../infraestructura/persistencia/repositorio-de-lotes-de-dte.drizzle.js';
import { ConfiguracionDeImportacionEnConfiguracion } from '../infraestructura/configuracion-de-importacion-en-configuracion.js';
import { ConsultasParaImportarDrizzle } from '../infraestructura/persistencia/consultas-para-importar.drizzle.js';
import { RepositorioParaImportarDrizzle } from '../infraestructura/persistencia/repositorio-para-importar.drizzle.js';
import { CreadorDeProveedoresEnMediador } from '../infraestructura/vecinos-en-mediador.js';
import { dependenciasDeDocumentos } from './documentos.js';
import { PermisosDelOperadorEnCuenta } from '../infraestructura/dinero-guardado-en-mediador.js';
import { modulosDelPago, piezasDePagos } from './pagos.js';

type Documentos = ReturnType<typeof dependenciasDeDocumentos>;

/** Lo que comparten los casos de uso de la bandeja: sus repositorios y cómo se proponen las filas. */
function dependenciasDeLaBandeja(documentos: Documentos) {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const consultasDeLaBandeja = new ConsultasDeLaBandejaDrizzle();
  const guardiaDelPeriodo = new GuardiaDelPeriodo(documentos);
  return {
    unidadDeTrabajo,
    auditoria,
    consultasDeLaBandeja,
    filas: new RepositorioDeDteRecibidosDrizzle(),
    autorizaciones: new AutorizacionesRegistradasFueraDrizzle(),
    armador: new ArmadorDeSolicitudDelDte(documentos),
    crearProponedor: (operador: Operador) =>
      new ProponedorDeDte({ ...documentos, consultasDeLaBandeja, guardiaDelPeriodo }, operador),
  };
}

type Bandeja = ReturnType<typeof dependenciasDeLaBandeja>;

/** Terceros crea el proveedor nuevo de una fila sin duplicar el NIT. */
function proveedorDeLaFila(bandeja: Bandeja): ProveedorDeLaFila {
  return new ProveedorDeLaFila({ creadorDeProveedores: new CreadorDeProveedoresEnMediador(), filas: bandeja.filas });
}

/** La vista previa ensaya con el mismo `ProveedorDeLaFila` que confirma, sin guardar nada. */
function vistaPrevia(bandeja: Bandeja, previsualizar: PrevisualizarDocumento): VistaPreviaDeDteRecibidos {
  const { anotador, pagos } = piezasDePagos();
  return new VistaPreviaDeDteRecibidos({
    revisorDePago: new RevisorDePagoDeLaFila({ anotador, pagos }),
    ...bandeja,
    previsualizar,
    facturasAnteriores: new RepositorioDeFacturasAnterioresDrizzle(),
    proveedorDeLaFila: proveedorDeLaFila(bandeja),
  });
}

/** El registro de cada fila es el mismo `RegistrarDocumento` del formulario. */
function confirmadorDeFila(documentos: Documentos, bandeja: Bandeja): ConfirmadorDeFila {
  return new ConfirmadorDeFila({
    ...documentos,
    ...bandeja,
    lotes: new RepositorioDeLotesDeDteDrizzle(),
    proveedorDeLaFila: proveedorDeLaFila(bandeja),
    registrar: new RegistrarDocumento(documentos),
  });
}

/** Cargar el archivo de la SAT: lee con el lector del core y escribe en lote en la bandeja. */
function importador(documentos: Documentos, bandeja: Bandeja): ImportarDteRecibidos {
  return new ImportarDteRecibidos({
    unidadDeTrabajo: bandeja.unidadDeTrabajo,
    lector: crearLectorDeFilas(),
    configuracion: new ConfiguracionDeImportacionEnConfiguracion(),
    datosDeLaEmpresa: documentos.empresa,
    monedas: documentos.monedas,
    reloj: documentos.reloj,
    lotes: new RepositorioDeLotesDeDteDrizzle(),
    carga: new RepositorioParaImportarDrizzle(),
    consultas: new ConsultasParaImportarDrizzle(),
    auditoria: bandeja.auditoria,
  });
}

/** La conciliación lee la fecha de inicio de la empresa por el mediador, como el resto de la bandeja. */
function conciliador(bandeja: Bandeja, documentos: Documentos): ConciliarPeriodo {
  return new ConciliarPeriodo({
    unidadDeTrabajo: bandeja.unidadDeTrabajo,
    consultasDeConciliacion: new ConsultasDeConciliacionDrizzle(),
    datosDeLaEmpresa: documentos.empresa,
  });
}

const completador = (documentos: Documentos, bandeja: Bandeja) =>
  new CompletarDteRecibidos({
    ...documentos,
    ...bandeja,
    modulosDelPago,
    permisos: new PermisosDelOperadorEnCuenta(),
  });

/** Raíz de composición de la bandeja de DTE recibidos: confirma con el mismo registro que usa el formulario. */
export function rutasDeDteRecibidosComponidas() {
  const documentos = dependenciasDeDocumentos();
  const bandeja = dependenciasDeLaBandeja(documentos);
  const previsualizar = new PrevisualizarDocumento(documentos);
  return rutasDeDteRecibidos(
    new DteRecibidosControlador({
      listar: new ListarDteRecibidos({ ...bandeja, datosDeLaEmpresa: documentos.empresa }),
      completar: completador(documentos, bandeja),
      vistaPrevia: vistaPrevia(bandeja, previsualizar),
      confirmar: new ConfirmarDteRecibidos({
        ...bandeja,
        confirmador: confirmadorDeFila(documentos, bandeja),
        interpretarError: interpretarErrorDePostgres,
      }),
      solicitud: new ObtenerSolicitudDeDte({ ...bandeja, catalogos: documentos.catalogos }),
      descartar: new DescartarDteRecibidos(bandeja),
      restaurar: new RestaurarDteRecibido(bandeja),
      importar: importador(documentos, bandeja),
      conciliar: conciliador(bandeja, documentos),
    }),
  );
}
