import { mediador } from '../../core/mediador/contexto.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { AceptarDiferencias } from '../aplicacion/casos-uso/facturas/aceptar-diferencias.js';
import { AtenderBajaDeFactura } from '../aplicacion/casos-uso/facturas/atender-baja-de-factura.js';
import { ConsultarFacturasDeOrden, CotejarDocumento } from '../aplicacion/casos-uso/facturas/consultar-facturas.js';
import type { DependenciasDeFacturas } from '../aplicacion/casos-uso/facturas/dependencias.js';
import { DesligarFacturaDeOrden } from '../aplicacion/casos-uso/facturas/desligar-factura.js';
import { LigarEnBodegaLoQueLlego } from '../aplicacion/casos-uso/facturas/ligar-lo-que-llego.js';
import { LigarFacturaAOrden } from '../aplicacion/casos-uso/facturas/ligar-factura.js';
import { ListarFacturasPorLigar } from '../aplicacion/casos-uso/facturas/listar-por-ligar.js';
import { FacturasControlador } from '../http/facturas.controlador.js';
import { rutasFacturas } from '../http/facturas.rutas.js';
import { BodegaDeFacturasEnMediador, VecinosDeLaFacturaEnMediador } from '../infraestructura/facturas-en-mediador.js';
import { RepositorioDeFacturasDrizzle } from '../infraestructura/persistencia/repositorio-de-facturas.drizzle.js';
import { PoliticaDeCotejoEnConfiguracion } from '../infraestructura/politica-de-cotejo-en-configuracion.js';
import { dependenciasDeOrdenes } from './ordenes.js';

/** Los avisos del Libro antes de anular o eliminar un documento; con el módulo apagado no se oyen. */
function escucharAlLibro(dependencias: DependenciasDeFacturas): void {
  const atender = new AtenderBajaDeFactura(dependencias);
  mediador.escuchar('compras', 'libro-de-compras.documento_por_anular', (aviso, operador) =>
    atender.anular(operador, aviso),
  );
  mediador.escuchar('compras', 'libro-de-compras.documento_por_eliminar', (aviso, operador) =>
    atender.eliminar(operador, aviso),
  );
}

/** Raíz de composición de las facturas ligadas a las órdenes y su cotejo. */
export function rutasDeFacturas() {
  const dependencias: DependenciasDeFacturas = {
    ...dependenciasDeOrdenes(),
    facturas: new RepositorioDeFacturasDrizzle(),
    bodegaDeFacturas: new BodegaDeFacturasEnMediador(),
    vecinosDeLaFactura: new VecinosDeLaFacturaEnMediador(),
    politicaDeCotejo: new PoliticaDeCotejoEnConfiguracion(),
  };
  escucharAlLibro(dependencias);
  return rutasFacturas(
    new FacturasControlador({
      porLigar: new ListarFacturasPorLigar(dependencias),
      deLaOrden: new ConsultarFacturasDeOrden(dependencias),
      cotejar: new CotejarDocumento(dependencias),
      ligar: new LigarFacturaAOrden(dependencias),
      desligar: new DesligarFacturaDeOrden(dependencias),
      aceptar: new AceptarDiferencias(dependencias),
      enBodega: new LigarEnBodegaLoQueLlego(dependencias),
    }),
  );
}
