import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { SembrarConceptosDeLey } from '../aplicacion/casos-uso/conceptos/sembrar-conceptos-de-ley.js';
import type { DependenciasDeDias } from '../aplicacion/casos-uso/dias-de-cuadrilla/dependencias-de-dias.js';
import { GuardarDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/guardar-dia.js';
import { PrepararDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/preparar-dia.js';
import { DiasDeCuadrillaControlador } from '../http/dias-de-cuadrilla.controlador.js';
import { rutasDiasDeCuadrilla } from '../http/dias-de-cuadrilla.rutas.js';
import { ConsultasDeUbicacionDrizzle } from '../infraestructura/persistencia/adaptadores-de-la-ficha.drizzle.js';
import { ConsultasDeDiasDrizzle } from '../infraestructura/persistencia/consultas-de-dias.drizzle.js';
import { ConsultasDeJornadasDrizzle } from '../infraestructura/persistencia/consultas-de-jornadas.drizzle.js';
import { ConsultasDeLaPropuestaDrizzle } from '../infraestructura/persistencia/consultas-de-la-propuesta.drizzle.js';
import { RegistroDeOperacionesDrizzle } from '../infraestructura/persistencia/registro-de-operaciones.drizzle.js';
import { RepositorioConceptosDrizzle } from '../infraestructura/persistencia/repositorio-conceptos.drizzle.js';
import { RepositorioDeCuadrillasDrizzle } from '../infraestructura/persistencia/repositorio-de-cuadrillas.drizzle.js';
import { RepositorioDeDiasDrizzle } from '../infraestructura/persistencia/repositorio-de-dias.drizzle.js';
import { RepositorioDeNovedadesDrizzle } from '../infraestructura/persistencia/repositorio-de-novedades.drizzle.js';
import { RepositorioDePreciosDeLaborDrizzle } from '../infraestructura/persistencia/repositorio-de-precios-de-labor.drizzle.js';
import { PoliticasDeCuadrillasEnConfiguracion } from '../infraestructura/politicas-de-cuadrillas-en-configuracion.js';
import { lectorDeCifras } from './cifras.js';

function dependenciasDeDias(): DependenciasDeDias {
  const { unidadDeTrabajo, reloj } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    reloj,
    operaciones: new RegistroDeOperacionesDrizzle(),
    cuadrillas: new RepositorioDeCuadrillasDrizzle(),
    politicas: new PoliticasDeCuadrillasEnConfiguracion(),
    ubicacion: new ConsultasDeUbicacionDrizzle(),
    jornadas: new ConsultasDeJornadasDrizzle(),
    dias: new RepositorioDeDiasDrizzle(),
    consultas: new ConsultasDeDiasDrizzle(),
    propuesta: new ConsultasDeLaPropuestaDrizzle(),
    precios: new RepositorioDePreciosDeLaborDrizzle(),
    novedades: new RepositorioDeNovedadesDrizzle(),
    cifras: lectorDeCifras,
    sembrar: new SembrarConceptosDeLey(new RepositorioConceptosDrizzle()),
  };
}

/** Raíz de composición de El día de la cuadrilla. */
export function rutasDeDias() {
  const dependencias = dependenciasDeDias();
  return rutasDiasDeCuadrilla(
    new DiasDeCuadrillaControlador({
      preparar: new PrepararDiaDeCuadrilla(dependencias),
      guardar: new GuardarDiaDeCuadrilla(dependencias),
    }),
  );
}
