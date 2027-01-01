import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/inventarios-correcciones.contratos.js';
import '../../core/contratos/inventarios-produccion.contratos.js';
import { CorregirEntradaDeProduccion } from '../aplicacion/casos-uso/produccion/corregir-entrada-de-produccion.js';
import { RevisarArticulosYaContados } from '../aplicacion/casos-uso/produccion/revisar-articulos-ya-contados.js';
import { ArticulosYaContadosDrizzle } from '../infraestructura/persistencia/articulos-ya-contados.consulta.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AjustarCostoDeOrigen } from '../aplicacion/casos-uso/produccion/ajustar-costo-de-origen.js';
import { RepartosDeDocumentos } from '../aplicacion/casos-uso/produccion/repartos-de-documentos.js';
import { DesglosarPorSalida } from '../aplicacion/casos-uso/produccion/desglosar-por-salida.js';
import type { DependenciasDeProduccion } from '../aplicacion/casos-uso/produccion/dependencias-de-produccion.js';
import { RegistrarEntradaDeProduccion } from '../aplicacion/casos-uso/produccion/registrar-entrada-de-produccion.js';
import { RegistrarSalidaAProduccion } from '../aplicacion/casos-uso/produccion/registrar-salida-a-produccion.js';
import { ProponerLotes } from '../aplicacion/casos-uso/produccion/proponer-lotes.js';
import { MarcarSiLlevaExistencia } from '../aplicacion/casos-uso/articulos/marcar-si-lleva-existencia.js';
import { ExistenciaDeArticulosDrizzle } from '../infraestructura/persistencia/existencia-de-articulos.drizzle.js';
import { AlmacenDeLotesDrizzle } from '../infraestructura/persistencia/almacen-de-lotes.drizzle.js';
import { ConsultasDeProduccionDrizzle } from '../infraestructura/persistencia/consultas-de-produccion.drizzle.js';
import { ConsultarRegimenDeIva } from '../aplicacion/casos-uso/produccion/consultar-regimen-de-iva.js';
import { DatosFiscalesParaIvaDrizzle } from '../infraestructura/persistencia/datos-fiscales-para-iva.drizzle.js';
import { MedirRenglones } from '../aplicacion/casos-uso/produccion/medir-renglones.js';
import { TomarCandadosDeProduccion } from '../aplicacion/casos-uso/produccion/tomar-candados-de-produccion.js';
import { SaldosParaMedirDrizzle } from '../infraestructura/persistencia/saldos-para-medir.drizzle.js';
import { dependenciasDeAjustes } from './ajustes.js';
import { dependenciasDelKardex } from './movimientos.js';

const MODULO = 'inventarios';

function dependenciasDeProduccion(): DependenciasDeProduccion {
  return {
    ...dependenciasDelKardex(),
    produccion: new ConsultasDeProduccionDrizzle(),
    lotes: new AlmacenDeLotesDrizzle(),
  };
}

/** Lo que no mueve inventario: proponer de qué lote sacar y marcar lo que no lleva existencia. */
function atenderPedidosSobreArticulos(dependencias: DependenciasDeProduccion): void {
  const propuesta = new ProponerLotes(dependencias);
  mediador.atender(MODULO, 'inventarios.proponer_lotes', (datos, operador) => propuesta.ejecutar(operador, datos));
  const marca = new MarcarSiLlevaExistencia({ ...dependencias, articulos: new ExistenciaDeArticulosDrizzle() });
  mediador.atender(MODULO, 'inventarios.marcar_si_lleva_existencia', (datos, operador) =>
    marca.ejecutar(operador, datos),
  );
}

/** Lo que Producción pide antes de mover: medir sus renglones y tomar los candados en el orden de siempre. */
function atenderPedidosDeProduccion(dependencias: DependenciasDeProduccion): void {
  const medicion = new MedirRenglones({ ...dependencias, saldos: new SaldosParaMedirDrizzle() });
  mediador.atender(MODULO, 'inventarios.medir_renglones', (datos, operador) => medicion.ejecutar(operador, datos));
  const regimen = new ConsultarRegimenDeIva({ ...dependencias, fiscal: new DatosFiscalesParaIvaDrizzle() });
  mediador.atender(MODULO, 'inventarios.regimen_de_iva_en', (datos, operador) => regimen.ejecutar(operador, datos));
  const candados = new TomarCandadosDeProduccion(dependenciasDeAjustes());
  mediador.atender(MODULO, 'inventarios.tomar_candados_de_produccion', (datos, operador) =>
    candados.ejecutar(operador, datos),
  );
}

/** La corrección de peso de un lote (D2): la revisión de los conteos y el documento que la aplica. */
function atenderCorreccionesDePeso(dependencias: DependenciasDeProduccion): void {
  const revision = new RevisarArticulosYaContados({ ...dependencias, conteos: new ArticulosYaContadosDrizzle() });
  mediador.atender(MODULO, 'inventarios.revisar_articulos_ya_contados', (datos, operador) =>
    revision.ejecutar(operador, datos),
  );
  const correccion = new CorregirEntradaDeProduccion(dependencias);
  mediador.atender(MODULO, 'inventarios.corregir_entrada_de_produccion', (datos, operador) =>
    correccion.ejecutar(operador, datos),
  );
}

/**
 * Atiende por el mediador las órdenes que Cultivos y Producción le piden a Inventarios (`docs/modulos/diseno-ventas-y-caja.md`
 * §7.1): la salida de insumos, la entrada de lo producido (con su lote), la propuesta de lotes, el ajuste de costo de origen y su desglose por salida. No tienen ruta HTTP ni piden permiso propio: lo exige la
 * ruta de quien las ordena. Se anulan con `inventarios.anular_documento_de_origen`. Devuelve un plugin vacío para
 * encajar en la lista de rutas del módulo.
 */
export function atenderOrdenesDeProduccion(): FastifyPluginAsync {
  const dependencias = dependenciasDeProduccion();
  const salida = new RegistrarSalidaAProduccion(dependencias);
  const entrada = new RegistrarEntradaDeProduccion(dependencias);
  const ajuste = new AjustarCostoDeOrigen(dependencias);
  mediador.atender(MODULO, 'inventarios.registrar_salida_a_produccion', (datos, operador) =>
    salida.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'inventarios.registrar_entrada_de_produccion', (datos, operador) =>
    entrada.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'inventarios.ajustar_costo_de_origen', (datos, operador) =>
    ajuste.ejecutar(operador, datos),
  );
  atenderPedidosSobreArticulos(dependencias);
  atenderPedidosDeProduccion(dependencias);
  atenderCorreccionesDePeso(dependencias);
  const desglose = new DesglosarPorSalida(dependencias);
  mediador.atender(MODULO, 'inventarios.desglosar_por_salida', (datos, operador) => desglose.ejecutar(operador, datos));
  const repartos = new RepartosDeDocumentos(dependencias);
  mediador.atender(MODULO, 'inventarios.repartos_de_documentos', (datos, operador) =>
    repartos.ejecutar(operador, datos),
  );
  return async () => {};
}
