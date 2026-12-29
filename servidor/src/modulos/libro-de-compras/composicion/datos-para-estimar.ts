import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/libro-de-compras-estimacion.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ConsultarDatosParaEstimar } from '../aplicacion/casos-uso/estimacion/consultar-datos-para-estimar.js';
import { ConfiguracionFiscalEnConfiguracion } from '../infraestructura/configuracion-fiscal-en-configuracion.js';
import { CatalogosParaDocumentosDrizzle } from '../infraestructura/persistencia/catalogos-para-documentos.drizzle.js';
import { RepositorioDeDatosFiscalesDeEmpresaDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-fiscales-de-empresa.drizzle.js';
import { RepositorioDeDatosFiscalesDeProveedorDrizzle } from '../infraestructura/persistencia/repositorios-de-datos-fiscales.drizzle.js';

/** Raíz de composición de la orden `libro-de-compras.datos_para_estimar_compra` (sin rutas). */
export function ordenDeDatosParaEstimarComponida(): FastifyPluginAsync {
  const consultar = new ConsultarDatosParaEstimar({
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    datosFiscalesDeEmpresa: new RepositorioDeDatosFiscalesDeEmpresaDrizzle(),
    datosFiscalesDeProveedor: new RepositorioDeDatosFiscalesDeProveedorDrizzle(),
    catalogos: new CatalogosParaDocumentosDrizzle(),
    configuracion: new ConfiguracionFiscalEnConfiguracion(),
  });
  mediador.atender('libro-de-compras', 'libro-de-compras.datos_para_estimar_compra', (datos, operador) =>
    consultar.ejecutar(operador, datos),
  );
  return async () => {};
}
