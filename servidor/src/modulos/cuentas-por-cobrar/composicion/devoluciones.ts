import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/bancos.contratos.js';
import { duenosDeEmpresas, permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularDevolucion } from '../aplicacion/casos-uso/devoluciones/anular-devolucion.js';
import {
  ListarDevoluciones,
  ObtenerDevolucion,
  ObtenerMediosDeDevolucion,
} from '../aplicacion/casos-uso/devoluciones/leer-devoluciones.js';
import {
  ArchivarHojaFirmada,
  EmitirConstanciaDeDevolucion,
} from '../aplicacion/casos-uso/devoluciones/papeles-de-la-devolucion.js';
import { RegistrarDevolucion } from '../aplicacion/casos-uso/devoluciones/registrar-devolucion.js';
import { DevolucionesControlador } from '../http/devoluciones.controlador.js';
import { rutasDeDevoluciones } from '../http/devoluciones.rutas.js';
import { AprobacionesDeBancosEnMediador } from '../infraestructura/aprobaciones-de-bancos-en-mediador.js';
import { nombresDelCliente } from '../infraestructura/persistencia/nombres-del-cliente.consulta.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { EntornoDelCobroEnElSistema } from '../infraestructura/entorno-y-configuracion-del-cobro.js';
import { OrdenesDeDevolucionAlBancoEnMediador } from '../infraestructura/ordenes-de-devoluciones-en-mediador.js';
import { AutorizacionesDeOperacionDrizzle } from '../infraestructura/persistencia/autorizaciones-de-operacion.drizzle.js';
import { ConsultasDeCobrosDrizzle } from '../infraestructura/persistencia/consultas-de-cobros.drizzle.js';
import { ConsultasDeDevolucionesDrizzle } from '../infraestructura/persistencia/consultas-de-devoluciones.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { LiberacionesDeSaldoDrizzle } from '../infraestructura/persistencia/liberaciones-de-saldo.drizzle.js';
import { MovimientosDeDocumentosDrizzle } from '../infraestructura/persistencia/movimientos-de-documentos.drizzle.js';
import { NumeradorDeDevolucionesDrizzle } from '../infraestructura/persistencia/numerador-de-devoluciones.drizzle.js';
import { PapelesDeDevolucionesDrizzle } from '../infraestructura/persistencia/papeles-de-devoluciones.drizzle.js';
import { RepositorioDeDevolucionesDrizzle } from '../infraestructura/persistencia/repositorio-de-devoluciones.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { SaldosDeDevolucionesDeVentaDrizzle } from '../infraestructura/persistencia/saldos-de-devoluciones-de-venta.drizzle.js';
import { SaldosDeCobrosDrizzle } from '../infraestructura/persistencia/saldos-de-cobros.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

const clientesDeDevoluciones = (nombres: ConsultasDeCobrosDrizzle) => ({
  nombreDelCliente: (clienteId: string) => nombres.nombreDelCliente(clienteId),
  nombresDelCliente,
});

const documentosDeLaDevolucion = () => ({
  documentos: new RepositorioDeDocumentosDrizzle(),
  movimientos: new MovimientosDeDocumentosDrizzle(),
  consultas: new ConsultasDeDocumentosDrizzle(),
});

const saldosDeLaDevolucion = () => ({
  saldos: new SaldosDeCobrosDrizzle(),
  saldosDeDevoluciones: new SaldosDeDevolucionesDeVentaDrizzle(),
});

export function dependenciasDeDevolver() {
  const { publicadorDeEventos, auditoria, reloj, correlativos } = dependenciasCompartidas();
  const nombres = new ConsultasDeCobrosDrizzle();
  return {
    guardia: guardiaDeFunciones(),
    publicadorEventos: publicadorDeEventos,
    auditoria,
    reloj,
    devoluciones: new RepositorioDeDevolucionesDrizzle(),
    lecturas: new ConsultasDeDevolucionesDrizzle(),
    numerador: new NumeradorDeDevolucionesDrizzle(correlativos),
    ...saldosDeLaDevolucion(),
    permisosDeUsuario,
    liberaciones: new LiberacionesDeSaldoDrizzle(),
    ...documentosDeLaDevolucion(),
    banco: new OrdenesDeDevolucionAlBancoEnMediador(),
    entorno: new EntornoDelCobroEnElSistema(),
    cargaInicial: new CargaInicialEnMediador(),
    autorizaciones: new AutorizacionesDeOperacionDrizzle(),
    duenos: duenosDeEmpresas,
    clientes: clientesDeDevoluciones(nombres),
    recibos: nombres,
    aprobaciones: new AprobacionesDeBancosEnMediador(),
  };
}

/** Raíz de composición de las devoluciones de saldos a favor. */
export function rutasDeDevolucionesComponidas(): FastifyPluginAsync {
  const dependencias = dependenciasDeDevolver();
  const papeles = new PapelesDeDevolucionesDrizzle();
  return rutasDeDevoluciones(
    new DevolucionesControlador({
      listar: new ListarDevoluciones(dependencias),
      obtener: new ObtenerDevolucion(dependencias),
      medios: new ObtenerMediosDeDevolucion(dependencias),
      registrar: new RegistrarDevolucion(dependencias),
      anular: new AnularDevolucion(dependencias),
      constancia: new EmitirConstanciaDeDevolucion({ ...dependencias, papeles }),
      archivarHoja: new ArchivarHojaFirmada({ ...dependencias, papeles }),
    }),
  );
}
