import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ConversorDeSuperficies } from '../aplicacion/conversor-de-superficies.js';
import { LectorDeTierraSembrada } from '../aplicacion/lector-de-tierra-sembrada.js';
import type { DependenciasDeCiclos } from '../aplicacion/casos-uso/ciclos/dependencias-de-ciclos.js';
import type { DependenciasDePlantaciones } from '../aplicacion/casos-uso/plantaciones/dependencias-de-plantaciones.js';
import { ValidadorDeAreaSembrada } from '../aplicacion/validador-de-area-sembrada.js';
import { ConfiguracionDeSuperficiesEnConfiguracion } from '../infraestructura/configuracion-de-superficies-en-configuracion.js';
import { ContratosDeRentaEnMediador } from '../infraestructura/renta-en-especie-en-mediador.js';
import { ParcelasEnMediador } from '../infraestructura/parcelas-en-mediador.js';
import { CandadosDeParcelasDrizzle } from '../infraestructura/persistencia/candados-de-parcelas.drizzle.js';
import { ConsultasCiclosDrizzle } from '../infraestructura/persistencia/consultas-ciclos.drizzle.js';
import { ConsultasPlantacionesDrizzle } from '../infraestructura/persistencia/consultas-plantaciones.drizzle.js';
import { OcupacionDeParcelasDrizzle } from '../infraestructura/persistencia/ocupacion-de-parcelas.drizzle.js';
import { ReferenciasDeSiembrasDrizzle } from '../infraestructura/persistencia/referencias-de-siembras.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioPlantacionesDrizzle } from '../infraestructura/persistencia/repositorio-plantaciones.drizzle.js';

/** Lo que comparten los ciclos, las plantaciones y los avisos de Parcelas: la comprobación del uso y del área. */
export function piezasDeSiembras() {
  const ocupacion = new OcupacionDeParcelasDrizzle();
  const parcelas = new ParcelasEnMediador();
  const conversor = new ConversorDeSuperficies(new ConfiguracionDeSuperficiesEnConfiguracion());
  const referencias = new ReferenciasDeSiembrasDrizzle();
  const candados = new CandadosDeParcelasDrizzle();
  const tierra = new LectorDeTierraSembrada({ ramas: parcelas, ocupacion });
  const validador = new ValidadorDeAreaSembrada({ parcelas, candados, tierra, superficies: conversor, referencias });
  return { ocupacion, parcelas, conversor, validador, referencias, candados, tierra };
}

type Piezas = ReturnType<typeof piezasDeSiembras>;

export function dependenciasDeCiclos(piezas: Piezas): DependenciasDeCiclos {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    repositorio: new RepositorioCiclosDrizzle(),
    consultas: new ConsultasCiclosDrizzle(),
    referencias: piezas.referencias,
    conversor: piezas.conversor,
    validador: piezas.validador,
    tierra: piezas.tierra,
    contratos: new ContratosDeRentaEnMediador(),
  };
}

export function dependenciasDePlantaciones(piezas: Piezas): DependenciasDePlantaciones {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    repositorio: new RepositorioPlantacionesDrizzle(),
    consultas: new ConsultasPlantacionesDrizzle(),
    referencias: piezas.referencias,
    conversor: piezas.conversor,
  };
}
