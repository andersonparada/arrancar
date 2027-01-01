import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { BuscarVentasPorLigar } from '../aplicacion/casos-uso/ligas/buscar-ventas-por-ligar.js';
import { ListarVentasDeLaFactura } from '../aplicacion/casos-uso/ligas/listar-ventas-de-la-factura.js';
import { rutasDeLigas } from '../http/ligas.rutas.js';
import { ventasDeLaFactura } from '../infraestructura/persistencia/factura-ligada.consulta.js';
import { GuardarLiga, SoltarLiga } from '../aplicacion/casos-uso/ligas/guardar-y-soltar-liga.js';
import { PrepararLiga } from '../aplicacion/casos-uso/ligas/preparar-liga.js';
import { ConsultasParaVenderDrizzle } from '../infraestructura/persistencia/consultas-para-vender.drizzle.js';
import { LimiteDeLaVentaMenorEnConfiguracion } from '../infraestructura/limite-de-venta-menor-en-configuracion.js';
import { guardiaDeFunciones } from './funciones.js';
import { LigasDrizzle } from '../infraestructura/persistencia/ligas.drizzle.js';
import { PlazoParaLigarEnConfiguracion } from '../infraestructura/plazo-para-ligar-en-configuracion.js';

const MODULO = 'cuentas-por-cobrar';

/** Buscar y preparar una liga; los usan las órdenes del Libro y «Venta con factura». */
export function casosParaLigar() {
  const guardia = guardiaDeFunciones();
  const ligas = new LigasDrizzle();
  const limite = new LimiteDeLaVentaMenorEnConfiguracion();
  return {
    buscarPorLigar: new BuscarVentasPorLigar({ guardia, ligas, plazo: new PlazoParaLigarEnConfiguracion(), limite }),
    prepararLiga: new PrepararLiga({ guardia, ligas, paraVender: new ConsultasParaVenderDrizzle(), limite }),
    ligas,
  };
}

/** Lo que las pantallas leen de las ligas. */
export const rutasDeLecturaDeLigas = () =>
  rutasDeLigas({
    porLigar: casosParaLigar().buscarPorLigar,
    deLaFactura: new ListarVentasDeLaFactura({ guardia: guardiaDeFunciones(), ventasDeLaFactura }),
  });

/** Lo que el Libro de ventas pide para ligar una factura con ventas ya anotadas (VCJ-9). */
export function atenderLigas(): void {
  const { auditoria } = dependenciasCompartidas();
  const guardia = guardiaDeFunciones();
  const ligas = new LigasDrizzle();
  const { buscarPorLigar: buscar, prepararLiga: preparar } = casosParaLigar();
  const guardar = new GuardarLiga({ guardia, ligas, auditoria });
  const soltar = new SoltarLiga({ guardia, ligas, auditoria });
  mediador.atender(MODULO, 'cuentas-por-cobrar.ventas_por_ligar', (datos, operador) =>
    buscar.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'cuentas-por-cobrar.preparar_liga', (datos, operador) => preparar.ejecutar(operador, datos));
  mediador.atender(MODULO, 'cuentas-por-cobrar.guardar_liga', (datos, operador) => guardar.ejecutar(operador, datos));
  mediador.escuchar(MODULO, 'libro-de-ventas.documento_por_anular', (aviso, operador) =>
    soltar.ejecutar(operador, aviso),
  );
}
