import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AtenderCambioDelPagoSustituto } from '../aplicacion/casos-uso/cheques-anulados/atender-cambio-del-pago-sustituto.js';
import {
  ListarChequesAnulados,
  ListarPagosSustitutos,
} from '../aplicacion/casos-uso/cheques-anulados/consultas-de-la-bandeja.js';
import type { DependenciasDeLaBandeja } from '../aplicacion/casos-uso/cheques-anulados/dependencias-de-la-bandeja.js';
import { DescartarDeudaDeChequeAnulado } from '../aplicacion/casos-uso/cheques-anulados/descartar-deuda-de-cheque-anulado.js';
import { DeshacerDecisionDeChequeAnulado } from '../aplicacion/casos-uso/cheques-anulados/deshacer-decision-de-cheque-anulado.js';
import { ReconocerDeudaDeChequeAnulado } from '../aplicacion/casos-uso/cheques-anulados/reconocer-deuda-de-cheque-anulado.js';
import { ChequesAnuladosControlador } from '../http/cheques-anulados.controlador.js';
import { rutasDeChequesAnulados } from '../http/cheques-anulados.rutas.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { PagoSustitutoEnBancosEnMediador } from '../infraestructura/pago-sustituto-en-mediador.js';
import { BandejaDeBancosDrizzle } from '../infraestructura/persistencia/bandeja-de-bancos.drizzle.js';
import { CargosDeChequeAnuladoDrizzle } from '../infraestructura/persistencia/cargos-de-cheque-anulado.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { ProveedoresDeLaBandejaDrizzle } from '../infraestructura/persistencia/proveedores-de-la-bandeja.drizzle.js';
import { RepositorioDeAplicacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-aplicaciones.drizzle.js';
import { RepositorioDeDecisionesDrizzle } from '../infraestructura/persistencia/repositorio-de-decisiones.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';

function dependencias(): DependenciasDeLaBandeja {
  const { unidadDeTrabajo, reloj, auditoria, publicadorDeEventos: publicadorEventos } = dependenciasCompartidas();
  const aplicaciones = new RepositorioDeAplicacionesDrizzle();
  return {
    unidadDeTrabajo,
    reloj,
    auditoria,
    publicadorEventos,
    aplicaciones,
    bancos: new BandejaDeBancosDrizzle(),
    decisiones: new RepositorioDeDecisionesDrizzle(),
    proveedores: new ProveedoresDeLaBandejaDrizzle(),
    cargos: new CargosDeChequeAnuladoDrizzle(),
    documentos: new RepositorioDeDocumentosDrizzle(aplicaciones),
    consultas: new ConsultasDeDocumentosDrizzle(),
    pagoSustituto: new PagoSustitutoEnBancosEnMediador(),
    cargaInicial: new CargaInicialEnMediador(),
  };
}

/**
 * Raíz de composición de la bandeja de cheques de apertura anulados: listar, reconocer, descartar y deshacer. También
 * atiende el aviso de Bancos antes de cambiar el movimiento que sirvió de pago sustituto.
 */
export function rutasDeChequesAnuladosComponidas(): FastifyPluginAsync {
  const piezas = dependencias();
  const atender = new AtenderCambioDelPagoSustituto(piezas);
  mediador.escuchar('cuentas-por-pagar', 'bancos.movimiento_por_cambiar', (aviso, operador) =>
    atender.ejecutar(operador, aviso),
  );
  return rutasDeChequesAnulados(
    new ChequesAnuladosControlador({
      listar: new ListarChequesAnulados(piezas),
      pagosSustitutos: new ListarPagosSustitutos(piezas),
      reconocer: new ReconocerDeudaDeChequeAnulado(piezas),
      descartar: new DescartarDeudaDeChequeAnulado(piezas),
      deshacer: new DeshacerDecisionDeChequeAnulado(piezas),
    }),
  );
}
