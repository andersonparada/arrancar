import { LectorDeRetencionesDrizzle } from '../infraestructura/persistencia/retenciones.drizzle.js';
import { RetencionesEnConfiguracion } from '../infraestructura/retenciones-en-configuracion.js';
import { RetencionesDeLaPlanillaDrizzle } from '../infraestructura/persistencia/retenciones-de-la-planilla.drizzle.js';
import { PoliticasDePagosEnConfiguracion } from '../infraestructura/politicas-de-pagos-en-configuracion.js';
import { lectorDeCifras } from './cifras.js';
import { PagarReintegro } from '../aplicacion/casos-uso/abonos/pagar-reintegro.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
export { permisosDeDescuentos } from '../permisos-de-descuentos.js';
import { PoliticaDeTrabajadoresEnConfiguracion } from '../infraestructura/politica-de-trabajadores-en-configuracion.js';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { AnularReintegro } from '../aplicacion/casos-uso/abonos/anular-reintegro.js';
import { RegistrarReintegro } from '../aplicacion/casos-uso/abonos/registrar-reintegro.js';
import { AnularAbono } from '../aplicacion/casos-uso/abonos/anular-abono.js';
import { ListarAbonos } from '../aplicacion/casos-uso/abonos/listar-abonos.js';
import { RegistrarAbono } from '../aplicacion/casos-uso/abonos/registrar-abono.js';
import { AnularDescuento } from '../aplicacion/casos-uso/descuentos/anular-descuento.js';
import { InicioContableEnMediador } from '../infraestructura/inicio-contable-en-mediador.js';
import { CrearDescuento } from '../aplicacion/casos-uso/descuentos/crear-descuento.js';
import { ListarDescuentosParaExcel } from '../aplicacion/casos-uso/descuentos/listar-descuentos-para-excel.js';
import { EditarDescuento } from '../aplicacion/casos-uso/descuentos/editar-descuento.js';
import {
  ListarConceptosElegibles,
  ListarDescuentos,
  ObtenerDescuento,
} from '../aplicacion/casos-uso/descuentos/listar-y-obtener-descuentos.js';
import { RegistrarAnticipo } from '../aplicacion/casos-uso/descuentos/registrar-anticipo.js';
import { PlanDelAnticipo } from '../aplicacion/casos-uso/descuentos/plan-del-anticipo.js';
import { AnularCondonacion } from '../aplicacion/casos-uso/descuentos/anular-condonacion.js';
import { ListarCondonaciones } from '../aplicacion/casos-uso/descuentos/listar-condonaciones.js';
import { PagarAnticipo } from '../aplicacion/casos-uso/descuentos/pagar-anticipo.js';
import { TerminarDescuento } from '../aplicacion/casos-uso/descuentos/terminar-descuento.js';
import { segundaPersonaDeEmbargos } from './solicitudes-de-embargo.js';
import { intercambioDeDescuentos } from './descuentos-excel.js';
import { DineroGuardadoEnMediador } from '../infraestructura/dinero-guardado-en-mediador.js';
import { DescuentosControlador } from '../http/descuentos.controlador.js';
import { SembrarConceptosDeLey } from '../aplicacion/casos-uso/conceptos/sembrar-conceptos-de-ley.js';
import { NovedadesDeDescuentosDrizzle } from '../infraestructura/novedades-de-descuentos.drizzle.js';
import { RepositorioConceptosDrizzle } from '../infraestructura/persistencia/repositorio-conceptos.drizzle.js';
import { RepositorioDeCondonacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-condonaciones.drizzle.js';
import { AbonosControlador } from '../http/abonos.controlador.js';
import { rutasDeAbonos } from '../http/abonos.rutas.js';
import { rutasDeDescuentos } from '../http/descuentos.rutas.js';
import { OrdenesABancosEnMediador } from '../infraestructura/ordenes-a-bancos-en-mediador.js';
import { ConsultasDeTercerosParaExcel } from '../infraestructura/persistencia/consultas-de-terceros-para-excel.drizzle.js';
import { ConsultasDeTrabajadoresParaExcel } from '../infraestructura/persistencia/consultas-de-trabajadores-para-excel.drizzle.js';
import { ConsultasDeDescuentosDrizzle } from '../infraestructura/persistencia/consultas-de-descuentos.drizzle.js';
import { PoliticasDeAnticiposEnConfiguracion } from '../infraestructura/politicas-de-anticipos-en-configuracion.js';
import { RepositorioDeAbonosDrizzle } from '../infraestructura/persistencia/repositorio-de-abonos.drizzle.js';
import { RegistroDeOperacionesDrizzle } from '../infraestructura/persistencia/registro-de-operaciones.drizzle.js';
import { RepositorioDeEntregasDrizzle } from '../infraestructura/persistencia/repositorio-de-entregas.drizzle.js';
import { ConsultasDeDevolucionesDrizzle } from '../infraestructura/persistencia/consultas-de-devoluciones.drizzle.js';
import { AuditoriaDeDescuentos } from '../aplicacion/auditoria-de-descuentos.js';
import { RepositorioDeDescuentosDrizzle } from '../infraestructura/persistencia/repositorio-de-descuentos.drizzle.js';

type ConBancos = ReturnType<typeof dependenciasDeDescuentos>['conBancos'];
type Comunes = ReturnType<typeof dependenciasDeDescuentos>['comunes'];

/** Las novedades que Planilla pone al condonar o reintegrar. */
function novedadesDeDescuentos(reloj: Reloj) {
  const sembrar = new SembrarConceptosDeLey(new RepositorioConceptosDrizzle());
  return new NovedadesDeDescuentosDrizzle(
    reloj,
    (operador) => sembrar.ejecutar(operador),
    (operador) => new PoliticaDeTrabajadoresEnConfiguracion().finiquitoHabilitado(operador),
  );
}

type Compartidas = ReturnType<typeof dependenciasCompartidas>;

/** Lo que comparten todos los casos de uso de los descuentos: la base y la auditoría. */
function dependenciasComunes(compartidas: Compartidas) {
  const auditoria = new AuditoriaDeDescuentos(compartidas.auditoria);
  return {
    ...segundaPersonaDeEmbargos(auditoria),
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria,
    descuentos: new RepositorioDeDescuentosDrizzle(),
    consultas: new ConsultasDeDescuentosDrizzle(),
    finiquito: new PoliticaDeTrabajadoresEnConfiguracion(),
  };
}

/** Además, para los que pagan o informan: Bancos y los eventos. */
function dependenciasDeDescuentos() {
  const compartidas = dependenciasCompartidas();
  const comunes = dependenciasComunes(compartidas);
  const conBancos = {
    ...comunes,
    condonaciones: new RepositorioDeCondonacionesDrizzle(),
    entregas: new RepositorioDeEntregasDrizzle(),
    novedadesDeDescuentos: novedadesDeDescuentos(compartidas.reloj),
    bancarizacion: new PoliticasDePagosEnConfiguracion(lectorDeCifras),
    bancos: new OrdenesABancosEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
    dineroGuardado: new DineroGuardadoEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
    reloj: compartidas.reloj,
    periodos: new PeriodosContablesEnMediador(),
    eventos: compartidas.publicadorDeEventos,
    politicas: new PoliticasDeAnticiposEnConfiguracion(),
    inicioContable: new InicioContableEnMediador(),
  };
  return { comunes, conBancos };
}

/** Raíz de composición de los descuentos programados, los anticipos y sus abonos: aquí se eligen las implementaciones. */
export function rutasDeDescuentosComponidas(): FastifyPluginAsyncZod {
  const { comunes, conBancos } = dependenciasDeDescuentos();
  const descuentos = rutasDeLosDescuentos(comunes, conBancos);
  const abonos = rutasDeAbonos(controladorDeAbonos(conBancos));
  return async (app) => {
    await app.register(descuentos);
    await app.register(abonos);
  };
}

function rutasDeLosDescuentos(comunes: Comunes, conBancos: ConBancos) {
  const { eventos, politicas, reloj, inicioContable } = conBancos;
  const crear = new CrearDescuento({ ...comunes, eventos, politicas, reloj, inicioContable });
  const listar = new ListarDescuentosParaExcel({
    ...comunes,
    personas: new ConsultasDeTrabajadoresParaExcel(),
    terceros: new ConsultasDeTercerosParaExcel(),
  });
  return rutasDeDescuentos(
    controladorDeDescuentos(comunes, conBancos, crear),
    intercambioDeDescuentos({ listar, crear }),
  );
}

/** Los abonos usan lo mismo que los anticipos de Bancos (solo preguntan si está activo), el reloj y los períodos. */
function controladorDeAbonos(conBancos: ConBancos) {
  const dependencias = {
    ...conBancos,
    abonos: new RepositorioDeAbonosDrizzle(),
    devoluciones: new ConsultasDeDevolucionesDrizzle(),
    loRetenido: new LectorDeRetencionesDrizzle(),
    politicasDeRetenciones: new RetencionesEnConfiguracion(),
    retenciones: new RetencionesDeLaPlanillaDrizzle(),
  };
  return new AbonosControlador({
    listar: new ListarAbonos(dependencias),
    registrar: new RegistrarAbono(dependencias),
    anular: new AnularAbono(dependencias),
    registrarReintegro: new RegistrarReintegro(dependencias),
    anularReintegro: new AnularReintegro(dependencias),
    pagarReintegro: new PagarReintegro({ ...dependencias, separacion: new PoliticasDeAnticiposEnConfiguracion() }),
  });
}

function controladorDeDescuentos(comunes: Comunes, conBancos: ConBancos, crear: CrearDescuento) {
  const registrar = new RegistrarAnticipo({ ...conBancos, operaciones: new RegistroDeOperacionesDrizzle() });
  return new DescuentosControlador({
    listar: new ListarDescuentos(comunes),
    obtener: new ObtenerDescuento(conBancos),
    conceptosElegibles: new ListarConceptosElegibles(comunes),
    crear,
    editar: new EditarDescuento({ ...conBancos }),
    terminar: new TerminarDescuento({ ...conBancos }),
    anular: new AnularDescuento({
      ...conBancos,
      entregarAnticipo: (operador, datos) => registrar.entregarEnLaTransaccion(operador, datos),
    }),
    anularCondonacion: new AnularCondonacion(conBancos),
    condonaciones: new ListarCondonaciones(conBancos),
    plan: new PlanDelAnticipo(conBancos),
    anticipo: registrar,
    pagarAnticipo: new PagarAnticipo({ ...conBancos, operaciones: new RegistroDeOperacionesDrizzle() }),
  });
}
