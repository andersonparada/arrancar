import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import '../../core/contratos/bancos.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { AnularDeclaracion } from '../aplicacion/casos-uso/declaraciones/anular-declaracion.js';
import { AtenderMovimientoDeDeclaracion } from '../aplicacion/casos-uso/declaraciones/atender-movimiento-de-declaracion.js';
import {
  ConsultarAvisosDeDeclaraciones,
  ListarDeclaraciones,
  ObtenerCuotaMinima,
  ObtenerDeclaracion,
} from '../aplicacion/casos-uso/declaraciones/consultas-de-declaraciones.js';
import type { DependenciasDeDeclaraciones } from '../aplicacion/casos-uso/declaraciones/dependencias-de-declaraciones.js';
import { AnularPagoDeIsr } from '../aplicacion/casos-uso/declaraciones/anular-pago-de-isr.js';
import { ConsultarIsrDelMes, ListarPagosDeIsr } from '../aplicacion/casos-uso/declaraciones/consultas-de-isr.js';
import { PagarIsrRetenido } from '../aplicacion/casos-uso/declaraciones/isr-retenido.js';
import { MarcarPresentada } from '../aplicacion/casos-uso/declaraciones/marcar-presentada.js';
import { PagarDeclaracion } from '../aplicacion/casos-uso/declaraciones/pagar-declaracion.js';
import { PrepararDeclaracion } from '../aplicacion/casos-uso/declaraciones/preparar-declaracion.js';
import { DeclaracionesControlador } from '../http/declaraciones.controlador.js';
import { rutasDeDeclaraciones } from '../http/declaraciones.rutas.js';
import { IsrRetenidoControlador } from '../http/isr-retenido.controlador.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { OrdenesABancosEnMediador } from '../infraestructura/ordenes-a-bancos-en-mediador.js';
import { ConsultasDeDeclaracionesDrizzle } from '../infraestructura/persistencia/consultas-de-declaraciones.drizzle.js';
import { RegistroDeOperacionesDrizzle } from '../infraestructura/persistencia/registro-de-operaciones.drizzle.js';
import { RepositorioDeDeclaracionesDrizzle } from '../infraestructura/persistencia/repositorio-de-declaraciones.drizzle.js';
import { RepositorioDePagosDeIsrDrizzle } from '../infraestructura/persistencia/repositorio-de-pagos-de-isr.drizzle.js';
import { EstimadorDeLaCuotaMinima } from '../aplicacion/casos-uso/declaraciones/estimador-de-la-cuota-minima.js';
import { RepositorioDeAjustesMinimosDrizzle } from '../infraestructura/persistencia/ajustes-minimos.drizzle.js';
import { ConsultasDeLaCuotaMinimaDrizzle } from '../infraestructura/persistencia/cuota-minima.drizzle.js';
import { lectorDeCifras } from './cifras.js';
import { atenderLaCuotaMinimaSinRepartir } from './cuota-minima-sin-repartir.js';
import { PoliticasDeDeclaracionesEnConfiguracion } from '../infraestructura/politicas-de-declaraciones-en-configuracion.js';

/**
 * Raíz de composición de la declaración del IGSS y del pago del ISR retenido. También atiende el aviso de Bancos antes de
 * cambiar el movimiento de una declaración pagada o de un pago de ISR: se anulan desde Planilla.
 */
export function rutasDeDeclaracionesComponidas(): FastifyPluginAsyncZod {
  const dependencias = dependenciasDeDeclaraciones();
  const atender = new AtenderMovimientoDeDeclaracion(dependencias);
  mediador.escuchar('planilla', 'bancos.movimiento_por_cambiar', (aviso, operador) =>
    atender.ejecutar(operador, aviso),
  );
  atenderLaCuotaMinimaSinRepartir();
  return rutasDeDeclaraciones(controladorDeDeclaraciones(dependencias), controladorDelIsr(dependencias));
}

function dependenciasDeDeclaraciones(): DependenciasDeDeclaraciones {
  const compartidas = dependenciasCompartidas();
  const politicas = new PoliticasDeDeclaracionesEnConfiguracion();
  return {
    estimador: new EstimadorDeLaCuotaMinima({
      consultas: new ConsultasDeLaCuotaMinimaDrizzle(),
      cifras: lectorDeCifras,
      politicas,
      cargaInicial: new CargaInicialEnMediador(),
    }),
    ajustes: new RepositorioDeAjustesMinimosDrizzle(),
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    periodos: new PeriodosContablesEnMediador(),
    eventos: compartidas.publicadorDeEventos,
    operaciones: new RegistroDeOperacionesDrizzle(),
    declaraciones: new RepositorioDeDeclaracionesDrizzle(),
    pagosDeIsr: new RepositorioDePagosDeIsrDrizzle(),
    consultas: new ConsultasDeDeclaracionesDrizzle(),
    bancos: new OrdenesABancosEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
    politicas,
  };
}

function controladorDeDeclaraciones(dependencias: DependenciasDeDeclaraciones) {
  return new DeclaracionesControlador({
    listar: new ListarDeclaraciones(dependencias),
    obtener: new ObtenerDeclaracion(dependencias),
    cuotaMinima: new ObtenerCuotaMinima(dependencias),
    avisos: new ConsultarAvisosDeDeclaraciones(dependencias),
    preparar: new PrepararDeclaracion(dependencias),
    presentar: new MarcarPresentada(dependencias),
    pagar: new PagarDeclaracion(dependencias),
    anular: new AnularDeclaracion(dependencias),
  });
}

function controladorDelIsr(dependencias: DependenciasDeDeclaraciones) {
  return new IsrRetenidoControlador({
    listar: new ListarPagosDeIsr(dependencias),
    delMes: new ConsultarIsrDelMes(dependencias),
    pagar: new PagarIsrRetenido(dependencias),
    anular: new AnularPagoDeIsr(dependencias),
  });
}
