import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularDivision } from '../aplicacion/casos-uso/divisiones/anular-division.js';
import { ListarDivisiones, ObtenerDivision } from '../aplicacion/casos-uso/divisiones/consultar-divisiones.js';
import type { DependenciasDeDivisiones } from '../aplicacion/casos-uso/divisiones/dependencias-de-divisiones.js';
import { DividirCiclo } from '../aplicacion/casos-uso/divisiones/dividir-ciclo.js';
import { DivisionesControlador } from '../http/divisiones.controlador.js';
import { rutasDivisiones } from '../http/divisiones.rutas.js';
import { ConfiguracionDeDivisionesEnConfiguracion } from '../infraestructura/configuracion-de-divisiones-en-configuracion.js';
import { FechaDeInicioEnMediador } from '../infraestructura/fecha-de-inicio-en-mediador.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { ConsultasCiclosDrizzle } from '../infraestructura/persistencia/consultas-ciclos.drizzle.js';
import { ConsultasDeDivisionesDrizzle } from '../infraestructura/persistencia/consultas-de-divisiones.drizzle.js';
import { CostosParaDividirDrizzle } from '../infraestructura/persistencia/costos-para-dividir.drizzle.js';
import { FotosDeDivisionEnAuditoria } from '../infraestructura/persistencia/fotos-de-division.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioDePresupuestoDrizzle } from '../infraestructura/persistencia/repositorio-de-presupuesto.drizzle.js';
import { ConsultasDeProduccionesEsperadasDrizzle } from '../infraestructura/persistencia/consultas-de-producciones-esperadas.drizzle.js';
import { RepositorioDeProduccionesEsperadasDrizzle } from '../infraestructura/persistencia/repositorio-de-producciones-esperadas.drizzle.js';
import { RepositorioDeDivisionesDrizzle } from '../infraestructura/persistencia/repositorio-de-divisiones.drizzle.js';
import { piezasDeSiembras } from './siembras.js';

const produccionesEsperadas = () => ({
  repositorio: new RepositorioDeProduccionesEsperadasDrizzle(),
  consultas: new ConsultasDeProduccionesEsperadasDrizzle(),
});

function dependenciasDeDivisiones(): DependenciasDeDivisiones {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  const piezas = piezasDeSiembras();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    ciclos: new RepositorioCiclosDrizzle(),
    consultasDeCiclos: new ConsultasCiclosDrizzle(),
    referencias: piezas.referencias,
    conversor: piezas.conversor,
    validador: piezas.validador,
    auxiliar: new AuxiliarDeCostosDrizzle(),
    repositorio: new RepositorioDeDivisionesDrizzle(),
    consultas: new ConsultasDeDivisionesDrizzle(),
    costos: new CostosParaDividirDrizzle(),
    presupuesto: new RepositorioDePresupuestoDrizzle(),
    produccionesEsperadas: produccionesEsperadas(),
    fotos: new FotosDeDivisionEnAuditoria(),
    fechaDeInicio: new FechaDeInicioEnMediador(),
    configuracion: new ConfiguracionDeDivisionesEnConfiguracion(),
  };
}

/** Raíz de composición de las divisiones de ciclo: el único lugar donde se eligen las implementaciones. */
export function rutasDeDivisiones() {
  const dependencias = dependenciasDeDivisiones();
  return rutasDivisiones(
    new DivisionesControlador({
      listar: new ListarDivisiones(dependencias),
      obtener: new ObtenerDivision(dependencias),
      dividir: new DividirCiclo(dependencias),
      anular: new AnularDivision(dependencias),
    }),
  );
}
