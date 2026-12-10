import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularDeterioro } from '../aplicacion/casos-uso/deterioros/anular-deterioro.js';
import type { DependenciasDeDeterioros } from '../aplicacion/casos-uso/deterioros/dependencias-de-deterioros.js';
import { ListarDeterioros, ObtenerDeterioro } from '../aplicacion/casos-uso/deterioros/obtener-y-listar-deterioros.js';
import { RegistrarDeterioro } from '../aplicacion/casos-uso/deterioros/registrar-deterioro.js';
import { DeterioroControlador } from '../http/deterioros.controlador.js';
import { rutasDeterioros } from '../http/deterioros.rutas.js';
import { CargaInicialEnMediador } from '../infraestructura/entorno-del-kardex.js';
import { ConsultasDeDeteriorosDrizzle } from '../infraestructura/persistencia/consultas-de-deterioros.drizzle.js';
import { MesesCerradosEnLaBase } from '../infraestructura/persistencia/meses-cerrados.drizzle.js';
import { RepositorioDeDeteriorosDrizzle } from '../infraestructura/persistencia/repositorio-de-deterioros.drizzle.js';

export function dependenciasDeDeterioros(): DependenciasDeDeterioros {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    correlativos: compartidas.correlativos,
    publicadorEventos: compartidas.publicadorDeEventos,
    reloj: compartidas.reloj,
    cierres: new MesesCerradosEnLaBase(),
    cargaInicial: new CargaInicialEnMediador(),
    deterioros: new RepositorioDeDeteriorosDrizzle(),
    consultas: new ConsultasDeDeteriorosDrizzle(),
  };
}

/** Raíz de composición del deterioro a valor neto realizable: registrar, anular y consultar. */
export function rutasDeDeterioros() {
  const dependencias = dependenciasDeDeterioros();
  return rutasDeterioros(
    new DeterioroControlador({
      registrar: new RegistrarDeterioro(dependencias),
      anular: new AnularDeterioro(dependencias),
      listar: new ListarDeterioros(dependencias),
      obtener: new ObtenerDeterioro(dependencias),
    }),
  );
}
