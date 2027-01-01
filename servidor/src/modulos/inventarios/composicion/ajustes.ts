import { duenosDeEmpresas } from '../../core/autorizacion/contexto.js';
import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { RecalcularMerma } from '../aplicacion/casos-uso/ajustes/recalcular-merma.js';
import { AprobarAjuste } from '../aplicacion/casos-uso/ajustes/aprobar-ajuste.js';
import type { DependenciasDeAjustes } from '../aplicacion/casos-uso/ajustes/dependencias-de-ajustes.js';
import { ListarAjustes, ObtenerAjuste } from '../aplicacion/casos-uso/ajustes/obtener-y-listar-ajustes.js';
import { AnularAjuste, RechazarAjuste } from '../aplicacion/casos-uso/ajustes/rechazar-y-anular-ajuste.js';
import { ConsultarReferenciaDeCosto } from '../aplicacion/casos-uso/ajustes/referencia-de-costo.js';
import { RegistrarAjuste } from '../aplicacion/casos-uso/ajustes/registrar-ajuste.js';
import { AbrirSoporteDeAjuste, SubirSoporteDeAjuste } from '../aplicacion/casos-uso/ajustes/soportes-de-ajuste.js';
import { AjustesControlador } from '../http/ajustes.controlador.js';
import { rutasAjustes } from '../http/ajustes.rutas.js';
import { PoliticaDeAjustesEnConfiguracion } from '../infraestructura/politica-de-ajustes-en-configuracion.js';
import { ArchivosDeSoporteDrizzle } from '../infraestructura/persistencia/archivos-de-soporte.drizzle.js';
import { ConsultasDeAjustesDrizzle } from '../infraestructura/persistencia/consultas-de-ajustes.drizzle.js';
import { ConsultasDeCorreccionesDrizzle } from '../infraestructura/persistencia/consultas-de-correcciones.drizzle.js';
import { DatosFiscalesParaIvaDrizzle } from '../infraestructura/persistencia/datos-fiscales-para-iva.drizzle.js';
import { RepositorioDeAjustesDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes.drizzle.js';
import { RepositorioDeSoporteYFacturaDrizzle } from '../infraestructura/persistencia/soporte-y-factura.drizzle.js';
import { calculadorDeMerma } from './mermas.js';
import { dependenciasDelKardex } from './movimientos.js';
import { tienePermisoEnLaCuenta } from './permisos.js';

/**
 * La excepción del dueño pide además `ajustes.aprobar`, también al anular, que tiene su propio permiso. Primero se
 * busca al dueño: la sesión pregunta esto en cada carga y a quien no lo es no hace falta leerle los permisos.
 */
const elDuenoPuedeSolo = async (quien: ContextoEmpresa): Promise<boolean> =>
  (await duenosDeEmpresas.elUsuarioPuedeActuarSolo()) && tienePermisoEnLaCuenta(quien, 'inventarios.ajustes.aprobar');

export const politicaDeAjustes = () => new PoliticaDeAjustesEnConfiguracion(elDuenoPuedeSolo);

export function dependenciasDeAjustes(): DependenciasDeAjustes {
  const fiscal = new DatosFiscalesParaIvaDrizzle();
  return {
    ...dependenciasDelKardex(),
    ajustes: new RepositorioDeAjustesDrizzle(),
    consultasDeAjustes: new ConsultasDeAjustesDrizzle(fiscal),
    correcciones: new ConsultasDeCorreccionesDrizzle(),
    fiscal,
    politica: politicaDeAjustes(),
    soportes: dependenciasCompartidas().documentos,
    soporteYFactura: new RepositorioDeSoporteYFacturaDrizzle(),
    mermas: calculadorDeMerma(),
  };
}

/** Raíz de composición de los ajustes de faltantes y sobrantes con su aprobación y sus soportes. */
export function rutasDeAjustes() {
  const dependencias = { ...dependenciasDeAjustes(), archivos: new ArchivosDeSoporteDrizzle() };
  return rutasAjustes(
    new AjustesControlador({
      registrar: new RegistrarAjuste(dependencias),
      referenciaDeCosto: new ConsultarReferenciaDeCosto(dependencias),
      aprobar: new AprobarAjuste(dependencias),
      recalcularMerma: new RecalcularMerma(dependencias),
      rechazar: new RechazarAjuste(dependencias),
      anular: new AnularAjuste(dependencias),
      listar: new ListarAjustes(dependencias),
      obtener: new ObtenerAjuste(dependencias),
      subirSoporte: new SubirSoporteDeAjuste(dependencias),
      abrirSoporte: new AbrirSoporteDeAjuste(dependencias),
    }),
  );
}
