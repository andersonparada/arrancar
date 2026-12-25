import '../../core/contratos/cultivos.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularCosecha } from '../aplicacion/casos-uso/cosechas/anular-cosecha.js';
import type { DependenciasDeCosechas } from '../aplicacion/casos-uso/cosechas/dependencias-de-cosechas.js';
import { ListarCosechas } from '../aplicacion/casos-uso/cosechas/listar-cosechas.js';
import { ObtenerCosecha } from '../aplicacion/casos-uso/cosechas/obtener-cosecha.js';
import { RegistrarCosecha } from '../aplicacion/casos-uso/cosechas/registrar-cosecha.js';
import { revisorDeRenta } from './cierres.js';
import { CosechasControlador } from '../http/cosechas.controlador.js';
import { rutasCosechas } from '../http/cosechas.rutas.js';
import { ConfiguracionDeCosechasEnConfiguracion } from '../infraestructura/configuracion-de-cosechas-en-configuracion.js';
import { EntradaDeProduccionEnMediador } from '../infraestructura/entrada-de-produccion-en-mediador.js';
import { EnlacesDeOtrosIngresosEnMediador } from '../infraestructura/enlaces-de-otros-ingresos-en-mediador.js';
import { FechaDeInicioEnMediador } from '../infraestructura/fecha-de-inicio-en-mediador.js';
import { FechasAbiertasEnContabilidadEInventarios } from '../infraestructura/fechas-abiertas.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { ConsultasDeCosechasDrizzle } from '../infraestructura/persistencia/consultas-de-cosechas.drizzle.js';
import { ConsultasParaCostearDrizzle } from '../infraestructura/persistencia/consultas-para-costear.drizzle.js';
import { ReferenciasDeCosechasDrizzle } from '../infraestructura/persistencia/referencias-de-cosechas.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioDeCosechasDrizzle } from '../infraestructura/persistencia/repositorio-de-cosechas.drizzle.js';

function dependenciasDeCosechas(): DependenciasDeCosechas {
  const { unidadDeTrabajo, auditoria, reloj, correlativos, publicadorDeEventos } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    correlativos,
    publicadorDeEventos,
    ciclos: new RepositorioCiclosDrizzle(),
    repositorio: new RepositorioDeCosechasDrizzle(),
    consultas: new ConsultasDeCosechasDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    referencias: new ReferenciasDeCosechasDrizzle(),
    costos: new ConsultasParaCostearDrizzle(),
    configuracion: new ConfiguracionDeCosechasEnConfiguracion(),
    inventario: new EntradaDeProduccionEnMediador(),
    fechaDeInicio: new FechaDeInicioEnMediador(),
    fechas: new FechasAbiertasEnContabilidadEInventarios(),
    enlaces: new EnlacesDeOtrosIngresosEnMediador(),
    renta: revisorDeRenta(),
  };
}

/** Raíz de composición de las cosechas: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeCosechas() {
  const dependencias = dependenciasDeCosechas();
  return rutasCosechas(
    new CosechasControlador({
      listar: new ListarCosechas(dependencias),
      obtener: new ObtenerCosecha(dependencias),
      registrar: new RegistrarCosecha(dependencias),
      anular: new AnularCosecha(dependencias),
    }),
  );
}
