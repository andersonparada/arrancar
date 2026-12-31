import { FacturasSustituidasEnMediador } from '../infraestructura/facturas-sustituidas-en-mediador.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { interpretarErrorDePostgres } from '../../core/compartido/infraestructura/errores-de-postgres.js';
import { crearLectorDeFilas } from '../../core/intercambio/contexto.js';
import { CompletarDteEmitidos } from '../aplicacion/casos-uso/bandeja/completar-dte-emitidos.js';
import { ConfirmadorDeFila } from '../aplicacion/casos-uso/bandeja/confirmador-de-fila.js';
import {
  DescartarDteEmitidos,
  RestaurarDteEmitido,
} from '../aplicacion/casos-uso/bandeja/descartar-y-restaurar-dte-emitidos.js';
import { ImportarDteEmitidos } from '../aplicacion/casos-uso/bandeja/importar-dte-emitidos.js';
import { ListarDteEmitidos } from '../aplicacion/casos-uso/bandeja/listar-dte-emitidos.js';
import { RegistrarDteEmitidos } from '../aplicacion/casos-uso/bandeja/registrar-dte-emitidos.js';
import { RegistrarDocumentoDeVenta } from '../aplicacion/casos-uso/documentos/registrar-documento-de-venta.js';
import { DteEmitidosControlador } from '../http/dte-emitidos.controlador.js';
import { rutasDeDteEmitidos } from '../http/dte-emitidos.rutas.js';
import { ConfiguracionDeImportacionEnConfiguracion } from '../infraestructura/configuracion-de-importacion-en-configuracion.js';
import { AutorizacionesRegistradasFueraDrizzle } from '../infraestructura/persistencia/autorizaciones-registradas-fuera.drizzle.js';
import { ConsultasDeLaBandejaDrizzle } from '../infraestructura/persistencia/consultas-de-la-bandeja.drizzle.js';
import { ConsultasParaImportarDrizzle } from '../infraestructura/persistencia/consultas-para-importar.drizzle.js';
import { RepositorioDeDocumentosDeVentaDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos-de-venta.drizzle.js';
import { RepositorioDeDteEmitidosDrizzle } from '../infraestructura/persistencia/repositorio-de-dte-emitidos.drizzle.js';
import { RepositorioDeLotesDeDteDrizzle } from '../infraestructura/persistencia/repositorio-de-lotes-de-dte.drizzle.js';
import { RepositorioParaImportarDrizzle } from '../infraestructura/persistencia/repositorio-para-importar.drizzle.js';
import { CreadorDeClientesEnMediador } from '../infraestructura/vecinos-en-mediador.js';
import { dependenciasDeDocumentos } from './documentos.js';

type Documentos = ReturnType<typeof dependenciasDeDocumentos>;

/** Lo que comparten los casos de uso de la bandeja: sus repositorios y consultas. */
function dependenciasDeLaBandeja(documentos: Documentos) {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    catalogos: documentos.catalogos,
    repositorioDeDocumentos: new RepositorioDeDocumentosDeVentaDrizzle(),
    consultasDeLaBandeja: new ConsultasDeLaBandejaDrizzle(),
    filas: new RepositorioDeDteEmitidosDrizzle(),
    autorizaciones: new AutorizacionesRegistradasFueraDrizzle(),
  };
}

type Bandeja = ReturnType<typeof dependenciasDeLaBandeja>;

function importador(documentos: Documentos): ImportarDteEmitidos {
  return new ImportarDteEmitidos({
    unidadDeTrabajo: documentos.unidadDeTrabajo,
    auditoria: documentos.auditoria,
    reloj: documentos.reloj,
    datosDeLaEmpresa: documentos.empresa,
    lector: crearLectorDeFilas(),
    configuracion: new ConfiguracionDeImportacionEnConfiguracion(),
    lotes: new RepositorioDeLotesDeDteDrizzle(),
    carga: new RepositorioParaImportarDrizzle(),
    consultas: new ConsultasParaImportarDrizzle(),
    sustituidas: new FacturasSustituidasEnMediador(),
  });
}

function registrador(documentos: Documentos, bandeja: Bandeja): RegistrarDteEmitidos {
  const confirmador = new ConfirmadorDeFila({
    ...bandeja,
    lotes: new RepositorioDeLotesDeDteDrizzle(),
    creadorDeClientes: new CreadorDeClientesEnMediador(),
    datosDeLaEmpresa: documentos.empresa,
    registrar: new RegistrarDocumentoDeVenta(documentos),
  });
  return new RegistrarDteEmitidos({ ...bandeja, confirmador, interpretarError: interpretarErrorDePostgres });
}

/** Raíz de composición de la bandeja de DTE emitidos: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeDteEmitidosComponidas() {
  const documentos = dependenciasDeDocumentos();
  const bandeja = dependenciasDeLaBandeja(documentos);
  return rutasDeDteEmitidos(
    new DteEmitidosControlador({
      listar: new ListarDteEmitidos(bandeja),
      completar: new CompletarDteEmitidos(bandeja),
      registrar: registrador(documentos, bandeja),
      descartar: new DescartarDteEmitidos(bandeja),
      restaurar: new RestaurarDteEmitido(bandeja),
      importar: importador(documentos),
    }),
  );
}
