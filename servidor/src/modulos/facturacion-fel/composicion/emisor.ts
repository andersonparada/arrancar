import type { DependenciasCompartidas } from '../../core/compartido/aplicacion/dependencias-compartidas.js';
import { GuardarDatosDelEmisor } from '../aplicacion/casos-uso/emisor/guardar-datos-del-emisor.js';
import { MarcarEmpresaDePractica } from '../aplicacion/casos-uso/emisor/marcar-empresa-de-practica.js';
import { ObtenerDatosDelEmisor } from '../aplicacion/casos-uso/emisor/obtener-datos-del-emisor.js';
import { CerrarResolucion } from '../aplicacion/casos-uso/resoluciones/cerrar-resolucion.js';
import { ListarResoluciones } from '../aplicacion/casos-uso/resoluciones/listar-resoluciones.js';
import { RegistrarResolucion } from '../aplicacion/casos-uso/resoluciones/registrar-resolucion.js';
import { EmisorControlador } from '../http/emisor.controlador.js';
import { ActividadFiscalDrizzle } from '../infraestructura/persistencia/actividad-fiscal.drizzle.js';
import { RepositorioDeResolucionesDrizzle } from '../infraestructura/persistencia/repositorio-de-resoluciones.drizzle.js';
import { RepositorioDelEmisorDrizzle } from '../infraestructura/persistencia/repositorio-del-emisor.drizzle.js';

export function controladorDelEmisor({ unidadDeTrabajo, auditoria }: DependenciasCompartidas): EmisorControlador {
  const emisor = { unidadDeTrabajo, auditoria, repositorio: new RepositorioDelEmisorDrizzle() };
  const resoluciones = { unidadDeTrabajo, auditoria, repositorio: new RepositorioDeResolucionesDrizzle() };
  return new EmisorControlador({
    obtener: new ObtenerDatosDelEmisor(emisor),
    guardar: new GuardarDatosDelEmisor(emisor),
    marcarPractica: new MarcarEmpresaDePractica({ ...emisor, actividad: new ActividadFiscalDrizzle() }),
    listar: new ListarResoluciones(resoluciones),
    registrar: new RegistrarResolucion(resoluciones),
    cerrar: new CerrarResolucion(resoluciones),
  });
}
