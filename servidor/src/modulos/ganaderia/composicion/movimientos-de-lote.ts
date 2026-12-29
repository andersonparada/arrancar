import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { SalidasDeLote } from '../aplicacion/casos-uso/bajas/salidas-de-lote.js';
import { AnularMovimientoDeLote } from '../aplicacion/casos-uso/movimientos-de-lote/anular-movimiento.js';
import type { DependenciasDeMovimientos } from '../aplicacion/casos-uso/movimientos-de-lote/dependencias-de-movimientos.js';
import { ListarMovimientosDeLote } from '../aplicacion/casos-uso/movimientos-de-lote/listar-movimientos.js';
import { PasarCabezas } from '../aplicacion/casos-uso/movimientos-de-lote/pasar-cabezas.js';
import { RegistrarEntradaDeCabezas } from '../aplicacion/casos-uso/movimientos-de-lote/registrar-entrada.js';
import { RegistrarMuertes } from '../aplicacion/casos-uso/movimientos-de-lote/registrar-muertes.js';
import { MovimientosDeLoteControlador } from '../http/movimientos-de-lote.controlador.js';
import { rutasMovimientosDeLote } from '../http/movimientos-de-lote.rutas.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';
import { RetirosDeLotesDrizzle } from '../infraestructura/persistencia/lotes-en-retiro.drizzle.js';
import { RepositorioRegistrosDiariosDrizzle } from '../infraestructura/persistencia/repositorio-registros-diarios.drizzle.js';
import { dependenciasDeBajas } from './salidas.js';

export function dependenciasDeMovimientos(): DependenciasDeMovimientos {
  const bajas = dependenciasDeBajas();
  return {
    unidadDeTrabajo: bajas.unidadDeTrabajo,
    lotes: bajas.lotes,
    movimientos: bajas.movimientos,
    cierre: bajas.cierre,
    auditoria: bajas.auditoria,
    reloj: dependenciasCompartidas().reloj,
    configuracion: new ConfiguracionDeGanaderiaEnConfiguracion(),
    salidas: new SalidasDeLote(bajas),
    retiros: new RetirosDeLotesDrizzle(),
    registros: new RepositorioRegistrosDiariosDrizzle(),
  };
}

/** Raíz de composición del libro de cabezas de los lotes. */
export function rutasDeMovimientosDeLote() {
  const dependencias = dependenciasDeMovimientos();
  const casos = {
    listar: new ListarMovimientosDeLote(dependencias),
    entrada: new RegistrarEntradaDeCabezas(dependencias),
    muertes: new RegistrarMuertes(dependencias),
    paso: new PasarCabezas(dependencias),
    anular: new AnularMovimientoDeLote(dependencias),
  };
  return rutasMovimientosDeLote(new MovimientosDeLoteControlador(casos));
}
