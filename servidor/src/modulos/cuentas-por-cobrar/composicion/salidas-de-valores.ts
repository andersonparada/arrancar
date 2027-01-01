import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import '../../core/contratos/contabilidad.contratos.js';
import '../../core/contratos/planilla-dinero-guardado.contratos.js';
import '../../core/contratos/cuentas-por-pagar-dinero-guardado.contratos.js';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import type { DependenciasDeSalidasDePlanilla } from '../aplicacion/apoyo/salidas-de-valores/sacar-la-de-planilla.js';
import { ReponerSalidaDePlanilla } from '../aplicacion/casos-uso/salidas-de-valores/reponer-salida-de-planilla.js';
import { RevisarPagoDePlanilla } from '../aplicacion/casos-uso/salidas-de-valores/revisar-pago-de-planilla.js';
import { RepositorioDeAjustesDeConteoDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes-de-conteo.drizzle.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularSalidaDePlanilla } from '../aplicacion/casos-uso/salidas-de-valores/anular-salida-de-planilla.js';
import { DevolverDeProveedor } from '../aplicacion/casos-uso/salidas-de-valores/devolver-de-proveedor.js';
import { SacarParaProveedor } from '../aplicacion/casos-uso/salidas-de-valores/sacar-para-proveedor.js';
import { TomarElDineroGuardado } from '../aplicacion/casos-uso/salidas-de-valores/tomar-el-dinero-guardado.js';
import { SacarParaPlanilla } from '../aplicacion/casos-uso/salidas-de-valores/sacar-para-planilla.js';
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
import { ConsultasConceptosDeCajaDrizzle } from '../infraestructura/persistencia/consultas-conceptos-de-caja.drizzle.js';
import { RepositorioConceptosDeCajaDrizzle } from '../infraestructura/persistencia/repositorio-conceptos-de-caja.drizzle.js';
import { ConsultasDeSalidasDeValoresDrizzle } from '../infraestructura/persistencia/consultas-de-salidas-de-valores.drizzle.js';
import { DineroGuardadoDrizzle } from '../infraestructura/persistencia/dinero-guardado.drizzle.js';
import { RepositorioDeSalidasDeValoresDrizzle } from '../infraestructura/persistencia/repositorio-de-salidas-de-valores.drizzle.js';
import { atenderAlLibroDeCompras } from './dinero-de-compras.js';
import { guardiaDeFunciones } from './funciones.js';

/** Lo que necesita dar o anular una salida. */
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

/** La orden, la pregunta y el aviso de Planilla: pagar con el dinero guardado, saber si salió de ahí y anular. */
function atenderAPlanilla(dependencias: ReturnType<typeof dependenciasDeSalidas>): void {
  const completas = { ...dependencias, permisosDeUsuario };
  const turno = new TomarElDineroGuardado(dependencias.guardia);
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.tomar_dinero_guardado', (_datos, operador) =>
    turno.ejecutar(operador),
  );
  const sacar = new SacarParaPlanilla(completas);
  const anular = new AnularSalidaDePlanilla(completas);
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.sacar_para_planilla', (datos, operador) =>
    sacar.ejecutar(operador, datos),
  );
  atenderLaCorreccionDePagos(completas);
  mediador.responder('cuentas-por-cobrar', 'planilla.salio_del_dinero_guardado', async (documento) =>
    (await dependencias.salidas.hayVigenteDePlanilla(documento)) ? true : null,
  );
  mediador.escuchar('cuentas-por-cobrar', 'planilla.pago_en_efectivo_anulado', (datos, operador) =>
    anular.ejecutar(operador, datos),
  );
}

/** «Corregir el pago»: revisar el dinero guardado y reponer la salida con la fecha real. */
function atenderLaCorreccionDePagos(completas: DependenciasDeSalidasDePlanilla): void {
  const revisar = new RevisarPagoDePlanilla({
    ...completas,
    ajustesDeConteo: new RepositorioDeAjustesDeConteoDrizzle(),
  });
  const reponer = new ReponerSalidaDePlanilla(completas);
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.revisar_pago_de_planilla', (datos, operador) =>
    revisar.ejecutar(operador, datos),
  );
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.reponer_salida_de_planilla', (datos, operador) =>
    reponer.ejecutar(operador, datos),
  );
}

/** Las órdenes de Cuentas por pagar: pagar a un proveedor con el dinero guardado y devolverlo al anular. */
function atenderACuentasPorPagar(dependencias: ReturnType<typeof dependenciasDeSalidas>): void {
  const sacar = new SacarParaProveedor({ ...dependencias, permisosDeUsuario });
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.sacar_para_proveedor', (datos, operador) =>
    sacar.ejecutar(operador, datos),
  );
  const devolver = new DevolverDeProveedor(dependencias);
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.devolver_de_proveedor', (datos, operador) =>
    devolver.ejecutar(operador, datos),
  );
}

/** Cada concepto de gasto puede tener su cuenta (`contabilidad.llaves_de_enlace`). */
function responderLlavesDeEnlace(): void {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const conceptos = new ConsultasConceptosDeCajaDrizzle();
  mediador.responder('cuentas-por-cobrar', 'contabilidad.llaves_de_enlace', async ({ rol }, operador) => {
    if (rol !== 'gastos_del_dinero_guardado') return null;
    const todos = await unidadDeTrabajo.ejecutar(operador, () => conceptos.listar());
    return todos
      .filter(({ tipo }) => tipo === 'gasto')
      .map(({ id, nombre, activo }) => ({ llave: id, nombre, activo }));
  });
}

export function rutasDeSalidasDeValoresComponidas(): FastifyPluginAsync {
  const dependencias = dependenciasDeSalidas();
  atenderAPlanilla(dependencias);
  atenderACuentasPorPagar(dependencias);
  atenderAlLibroDeCompras(dependencias);
  responderLlavesDeEnlace();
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
