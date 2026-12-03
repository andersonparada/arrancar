import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PublicadorEventosTrasConfirmar } from '../../core/compartido/infraestructura/publicador-eventos-tras-confirmar.js';
import '../../core/contratos/activos-fijos-origen.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ActivadorDeActivos } from '../aplicacion/casos-uso/activos/activar-activos.js';
import { RegistradorDeBajas } from '../aplicacion/casos-uso/bajas/registrador-de-bajas.js';
import { AnularActivoDeOrigen } from '../aplicacion/casos-uso/origen/anular-activo-de-origen.js';
import { DarDeBajaDeOrigen } from '../aplicacion/casos-uso/origen/dar-de-baja-de-origen.js';
import { ObtenerDepreciacionDelMes } from '../aplicacion/casos-uso/origen/depreciacion-del-mes.js';
import { RecibirActivoDeOrigen } from '../aplicacion/casos-uso/origen/recibir-activo-de-origen.js';
import { CierresDrizzle } from '../infraestructura/persistencia/cierres.drizzle.js';
import { LectorDeDepreciacionDelMesDrizzle } from '../infraestructura/persistencia/depreciacion-del-mes.drizzle.js';
import { LectorDeOrigenDrizzle } from '../infraestructura/persistencia/lector-de-origen.drizzle.js';
import { RepositorioCostosDrizzle } from '../infraestructura/persistencia/repositorio-costos.drizzle.js';
import { TopesEnConfiguracion } from '../infraestructura/topes-en-configuracion.js';
import { dependenciasDeActivos, dependenciasDeUso } from './activos.js';
import { dependenciasDeBajas } from './bajas.js';

const MODULO = 'activos-fijos';

/** Los eventos de estas órdenes esperan a que se confirme la transacción del módulo que las manda. */
function publicadorTrasConfirmar() {
  return new PublicadorEventosTrasConfirmar(dependenciasCompartidas().publicadorEventos);
}

/** Recibir el activo: alta, costo y «disponible para uso» (con el activador de poner en uso). */
function recibirActivo(origen: LectorDeOrigenDrizzle) {
  const base = dependenciasDeActivos();
  return new RecibirActivoDeOrigen({
    ...base,
    origen,
    topes: new TopesEnConfiguracion(),
    costos: new RepositorioCostosDrizzle(),
    activador: new ActivadorDeActivos(dependenciasDeUso(base)),
    publicadorEventos: publicadorTrasConfirmar(),
  });
}

/** Los cuatro casos de uso de las órdenes, con sus dependencias. */
function casosDeUsoDeOrigen() {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const [origen, cierres] = [new LectorDeOrigenDrizzle(), new CierresDrizzle()];
  return {
    recibir: recibirActivo(origen),
    anular: new AnularActivoDeOrigen({ ...dependenciasDeActivos(), origen, cierres }),
    darDeBaja: new DarDeBajaDeOrigen({
      unidadDeTrabajo,
      origen,
      registrador: new RegistradorDeBajas({ ...dependenciasDeBajas(), publicadorEventos: publicadorTrasConfirmar() }),
    }),
    depreciacion: new ObtenerDepreciacionDelMes({
      unidadDeTrabajo,
      cierres,
      lector: new LectorDeDepreciacionDelMesDrizzle(),
    }),
  };
}

/**
 * Las órdenes que Activos fijos atiende para los módulos que le entregan activos (Cultivos): recibir el activo, anularlo,
 * darlo de baja y decir la depreciación del mes. Corren dentro de la transacción de quien manda; el permiso lo revisa la
 * ruta de ese módulo (CU-P23 a).
 */
function atenderOrdenesDeActivosFijos(): void {
  const { recibir, anular, darDeBaja, depreciacion } = casosDeUsoDeOrigen();
  mediador.atender(MODULO, 'activos-fijos.recibir_activo_de_origen', (d, o) => recibir.ejecutar(o, d));
  mediador.atender(MODULO, 'activos-fijos.anular_activo_de_origen', (d, o) => anular.ejecutar(o, d));
  mediador.atender(MODULO, 'activos-fijos.dar_de_baja', (d, o) => darDeBaja.ejecutar(o, d));
  mediador.atender(MODULO, 'activos-fijos.depreciacion_del_mes', (d, o) => depreciacion.ejecutar(o, d));
}

/** Registra las órdenes de origen al armar el módulo; no tiene rutas HTTP (el plugin va vacío). */
export function rutasDeOrigen(): FastifyPluginAsync {
  atenderOrdenesDeActivosFijos();
  return async () => {};
}
