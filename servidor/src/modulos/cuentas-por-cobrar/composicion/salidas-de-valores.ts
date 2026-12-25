import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { AnularSalida } from '../aplicacion/casos-uso/salidas-de-valores/anular-salida.js';
import { SembrarConceptosDeCaja } from '../aplicacion/apoyo/conceptos-de-caja/sembrar-conceptos-de-caja.js';
import { DarSalida } from '../aplicacion/casos-uso/salidas-de-valores/dar-salida.js';
import {
  ListarConceptosDeSalida,
  ListarSalidas,
  ObtenerSalida,
} from '../aplicacion/casos-uso/salidas-de-valores/leer-salidas.js';
import { SalidasDeValoresControlador } from '../http/salidas-de-valores.controlador.js';
import { rutasDeSalidasDeValores } from '../http/salidas-de-valores.rutas.js';
import { BancosActivoEnRegistro } from '../infraestructura/bancos-activo-en-registro.js';
import {
  ConceptosDeGastoDrizzle,
  ConteosDelDineroDrizzle,
  NumeradorDeSalidasDrizzle,
} from '../infraestructura/persistencia/apoyos-de-salidas.drizzle.js';
import { RepositorioConceptosDeCajaDrizzle } from '../infraestructura/persistencia/repositorio-conceptos-de-caja.drizzle.js';
import { ConsultasDeSalidasDeValoresDrizzle } from '../infraestructura/persistencia/consultas-de-salidas-de-valores.drizzle.js';
import { DineroGuardadoDrizzle } from '../infraestructura/persistencia/dinero-guardado.drizzle.js';
import { RepositorioDeSalidasDeValoresDrizzle } from '../infraestructura/persistencia/repositorio-de-salidas-de-valores.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/** Lo que necesita dar o anular una salida; también lo usará la orden de Planilla. */
export function dependenciasDeSalidas() {
  const { auditoria, reloj, correlativos, publicadorDeEventos } = dependenciasCompartidas();
  return {
    guardia: guardiaDeFunciones(),
    publicadorEventos: publicadorDeEventos,
    auditoria,
    reloj,
    periodos: new PeriodosContablesEnMediador(),
    salidas: new RepositorioDeSalidasDeValoresDrizzle(),
    lecturas: new ConsultasDeSalidasDeValoresDrizzle(),
    numerador: new NumeradorDeSalidasDrizzle(correlativos),
    dinero: new DineroGuardadoDrizzle(),
    conteos: new ConteosDelDineroDrizzle(),
    bancos: new BancosActivoEnRegistro(),
    conceptos: new ConceptosDeGastoDrizzle(),
    semillaDeConceptos: new SembrarConceptosDeCaja({ repositorio: new RepositorioConceptosDeCajaDrizzle() }),
  };
}

export function rutasDeSalidasDeValoresComponidas(): FastifyPluginAsync {
  const dependencias = dependenciasDeSalidas();
  return rutasDeSalidasDeValores(
    new SalidasDeValoresControlador({
      dar: new DarSalida(dependencias),
      anular: new AnularSalida(dependencias),
      listar: new ListarSalidas(dependencias),
      obtener: new ObtenerSalida(dependencias),
      conceptos: new ListarConceptosDeSalida(dependencias),
    }),
  );
}
