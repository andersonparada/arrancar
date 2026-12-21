import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/anular-proteccion.js';
import { AutorizarProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/autorizar-proteccion.js';
import { CerrarProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/cerrar-proteccion.js';
import { CorregirProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/corregir-proteccion.js';
import type { DependenciasDeProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/dependencias-de-proteccion.js';
import { ObtenerSeccionDeProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/obtener-seccion-de-proteccion.js';
import { RegistrarProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/registrar-proteccion.js';
import { ProteccionDeMaternidadControlador } from '../http/proteccion-de-maternidad.controlador.js';
import { rutasDeProteccionDeMaternidad } from '../http/proteccion-de-maternidad.rutas.js';
import { ConsultasDeTrabajadoresDrizzle } from '../infraestructura/persistencia/consultas-de-trabajadores.drizzle.js';
import { PoliticaDeProteccionEnConfiguracion } from '../infraestructura/politica-de-proteccion-en-configuracion.js';
import { RepositorioDeProteccionesDrizzle } from '../infraestructura/persistencia/repositorio-de-protecciones.drizzle.js';
import {
  RepositorioDeRelacionesDrizzle,
  RepositorioDeTrabajadoresDrizzle,
} from '../infraestructura/persistencia/repositorios-de-trabajadores.drizzle.js';
import { lectorDeCifras } from './cifras.js';

function dependenciasDeProteccion(): DependenciasDeProteccion {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    trabajadores: new RepositorioDeTrabajadoresDrizzle(),
    relaciones: new RepositorioDeRelacionesDrizzle(),
    consultas: new ConsultasDeTrabajadoresDrizzle(),
    protecciones: new RepositorioDeProteccionesDrizzle(),
    politica: new PoliticaDeProteccionEnConfiguracion(lectorDeCifras),
  };
}

/** Raíz de composición de la sección «Embarazo y lactancia» de la ficha: el único lugar donde se eligen las implementaciones. */
export function rutasDeLaProteccionDeMaternidad() {
  const dependencias = dependenciasDeProteccion();
  return rutasDeProteccionDeMaternidad(
    new ProteccionDeMaternidadControlador({
      obtener: new ObtenerSeccionDeProteccion(dependencias),
      registrar: new RegistrarProteccion(dependencias),
      corregir: new CorregirProteccion(dependencias),
      cerrar: new CerrarProteccion(dependencias),
      autorizar: new AutorizarProteccion(dependencias),
      anular: new AnularProteccion(dependencias),
    }),
  );
}
