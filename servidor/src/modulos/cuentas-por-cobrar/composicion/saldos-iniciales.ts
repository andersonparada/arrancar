import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/empresas.contratos.js';
import { rutasDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AplicarACuentaDeApertura } from '../aplicacion/casos-uso/cobros/aplicar-a-cuenta-de-apertura.js';
import { ListarCargosParaApertura } from '../aplicacion/casos-uso/cobros/listar-cargos-para-apertura.js';
import { CorregirSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/corregir-saldo-inicial.js';
import { CrearSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/crear-saldo-inicial.js';
import { EliminarSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/eliminar-saldo-inicial.js';
import {
  ListarSaldosIniciales,
  ObtenerSaldoInicial,
} from '../aplicacion/casos-uso/saldos-iniciales/leer-saldos-iniciales.js';
import { ObtenerCuadreDeSaldosIniciales } from '../aplicacion/casos-uso/saldos-iniciales/obtener-cuadre-de-saldos-iniciales.js';
import { RevisarCierreDeCarga } from '../aplicacion/manejadores/revisar-cierre-de-carga.js';
import { ValidarFechaDeInicio } from '../aplicacion/manejadores/validar-fecha-de-inicio.js';
import { SaldosInicialesControlador } from '../http/saldos-iniciales.controlador.js';
import { rutasDeSaldosIniciales } from '../http/saldos-iniciales.rutas.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { ClasesDeFormasDrizzle } from '../infraestructura/persistencia/clases-de-formas.drizzle.js';
import { EntornoDelCobroEnElSistema } from '../infraestructura/entorno-y-configuracion-del-cobro.js';
import { CondicionesDeClientesDrizzle } from '../infraestructura/persistencia/condiciones-de-clientes.drizzle.js';
import { ConsultasDeCobrosDrizzle } from '../infraestructura/persistencia/consultas-de-cobros.drizzle.js';
import { CabidaDeMovimientosDrizzle } from '../infraestructura/persistencia/cabida-de-movimientos.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { ConsultasDeLaCargaDrizzle } from '../infraestructura/persistencia/consultas-de-la-carga.drizzle.js';
import { FuncionesDeLaEmpresaDrizzle } from '../infraestructura/persistencia/funciones-de-la-empresa.drizzle.js';
import { RepositorioDeCobrosDrizzle } from '../infraestructura/persistencia/repositorio-de-cobros.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { SaldosInicialesDrizzle } from '../infraestructura/persistencia/saldos-iniciales.drizzle.js';
import { PlazoPorOmisionEnConfiguracion } from '../infraestructura/plazo-por-omision-en-configuracion.js';
import { guardiaDeFunciones } from './funciones.js';
import { intercambioDeSaldosIniciales } from './saldos-iniciales-excel.js';

function dependencias() {
  const { publicadorDeEventos, auditoria, reloj, correlativos } = dependenciasCompartidas();
  return {
    guardia: guardiaDeFunciones(),
    publicadorEventos: publicadorDeEventos,
    auditoria,
    reloj,
    correlativos,
    saldosIniciales: new SaldosInicialesDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    condiciones: new CondicionesDeClientesDrizzle(),
    plazo: new PlazoPorOmisionEnConfiguracion(),
    funciones: new FuncionesDeLaEmpresaDrizzle(),
    consultas: new ConsultasDeDocumentosDrizzle(),
    documentos: new RepositorioDeDocumentosDrizzle(),
    cobros: new RepositorioDeCobrosDrizzle(),
    lecturas: new ConsultasDeCobrosDrizzle(),
    cabida: new CabidaDeMovimientosDrizzle(),
    entorno: new EntornoDelCobroEnElSistema(),
  };
}

/** La pregunta del cierre de la carga y el aviso del cambio de la fecha de inicio. */
function atenderEmpresas(comunes: ReturnType<typeof dependencias>): void {
  const paraLaCarga = { ...comunes, consultas: new ConsultasDeLaCargaDrizzle() };
  const revisar = new RevisarCierreDeCarga(paraLaCarga);
  const validar = new ValidarFechaDeInicio(paraLaCarga);
  mediador.responder('cuentas-por-cobrar', 'empresas.revisar_cierre_de_carga', (datos, operador) =>
    revisar.ejecutar(operador, datos),
  );
  mediador.escuchar('cuentas-por-cobrar', 'empresas.fecha_de_inicio_por_cambiar', (aviso, operador) =>
    validar.ejecutar(operador, aviso),
  );
}

function casosDeUso(comunes: ReturnType<typeof dependencias>) {
  const consultas = new ConsultasDeLaCargaDrizzle();
  return {
    crear: new CrearSaldoInicial(comunes),
    corregir: new CorregirSaldoInicial(comunes),
    eliminar: new EliminarSaldoInicial(comunes),
    listar: new ListarSaldosIniciales({ ...comunes, formas: new ClasesDeFormasDrizzle() }),
    obtener: new ObtenerSaldoInicial(comunes),
    cuadre: new ObtenerCuadreDeSaldosIniciales({ ...comunes, consultas }),
    apertura: new AplicarACuentaDeApertura(comunes),
    cargosParaApertura: new ListarCargosParaApertura(comunes),
  };
}

/** Raíz de composición de la carga inicial de la cartera: saldos iniciales, su Excel y la cuenta de apertura. */
export function rutasDeSaldosInicialesComponidas(): FastifyPluginAsync {
  const comunes = dependencias();
  atenderEmpresas(comunes);
  const casos = casosDeUso(comunes);
  const rutas = rutasDeSaldosIniciales(new SaldosInicialesControlador(casos));
  const intercambio = intercambioDeSaldosIniciales(casos);
  return async (app) => {
    await app.register(rutas);
    rutasDeIntercambio(app, {
      ruta: '/cuentas-por-cobrar/saldos-iniciales',
      archivo: 'saldos-iniciales-de-clientes',
      permisos: {
        importar: 'cuentas-por-cobrar.saldos-iniciales.importar',
        exportar: 'cuentas-por-cobrar.saldos-iniciales.exportar',
      },
      intercambio,
    });
  };
}
