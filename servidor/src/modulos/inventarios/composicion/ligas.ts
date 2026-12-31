import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import '../../core/contratos/inventarios-por-facturar.contratos.js';
import { ConsultarEntradasParaLigar } from '../aplicacion/casos-uso/ligas/consultar-entradas-para-ligar.js';
import { ConsultarSalidaSinFactura } from '../aplicacion/casos-uso/ligas/consultar-salida-sin-factura.js';
import { DarDeBaja } from '../aplicacion/casos-uso/ligas/dar-de-baja.js';
import type { DependenciasDeLigas } from '../aplicacion/casos-uso/ligas/dependencias.js';
import { DesligarFactura } from '../aplicacion/casos-uso/ligas/desligar-factura.js';
import { DeshacerBaja } from '../aplicacion/casos-uso/ligas/deshacer-baja.js';
import { LigarFactura } from '../aplicacion/casos-uso/ligas/ligar-factura.js';
import { LigasControlador } from '../http/ligas.controlador.js';
import { rutasLigas } from '../http/ligas.rutas.js';
import { LineasDeCompraDrizzle } from '../infraestructura/persistencia/lineas-de-compra.drizzle.js';
import { BajasPorFacturarDrizzle } from '../infraestructura/persistencia/bajas-por-facturar.drizzle.js';
import { LigasPorFacturarDrizzle } from '../infraestructura/persistencia/ligas-por-facturar.drizzle.js';
import { PoliticaDeAjustesEnConfiguracion } from '../infraestructura/politica-de-ajustes-en-configuracion.js';
import { PoliticaDeLigasEnConfiguracion } from '../infraestructura/politica-de-ligas-en-configuracion.js';
import { dependenciasDeEntradasPorFacturar } from './entradas-por-facturar.js';

export function dependenciasDeLigas(): DependenciasDeLigas {
  return {
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
    ...dependenciasDeEntradasPorFacturar(),
    lineas: new LineasDeCompraDrizzle(),
    ligas: new LigasPorFacturarDrizzle(),
    bajas: new BajasPorFacturarDrizzle(),
    vecinos: {
      exigirLibre: (operador, documentoDeCompraId) =>
        mediador.avisar(operador, 'inventarios.liga_por_deshacer', { documentoDeCompraId }),
    },
    politicaDeLigas: new PoliticaDeLigasEnConfiguracion(),
    politicaDeAjustes: new PoliticaDeAjustesEnConfiguracion(),
  };
}

/** Raíz de composición de ligar, desligar y dar de baja lo que llegó antes de la factura. */
export function rutasDeLigas() {
  const d = dependenciasDeLigas();
  return rutasLigas(
    new LigasControlador({
      ligar: new LigarFactura(d),
      desligar: new DesligarFactura(d),
      darDeBaja: new DarDeBaja(d),
      deshacerBaja: new DeshacerBaja(d),
      sinFactura: new ConsultarSalidaSinFactura(d),
      paraLigar: new ConsultarEntradasParaLigar(d),
    }),
  );
}
