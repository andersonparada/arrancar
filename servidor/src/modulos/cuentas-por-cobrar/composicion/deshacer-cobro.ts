import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { LibroDeVentasEnMediador } from '../infraestructura/libro-de-ventas-en-mediador.js';
import { RetencionesDelLibroEnMediador } from '../infraestructura/ordenes-de-cobros-en-mediador.js';
import { OrdenesDeDevolucionAlBancoEnMediador } from '../infraestructura/ordenes-de-devoluciones-en-mediador.js';
import { AnulacionDeCobrosDrizzle } from '../infraestructura/persistencia/anulacion-de-cobros.drizzle.js';
import { ConsultasDeCobrosDrizzle } from '../infraestructura/persistencia/consultas-de-cobros.drizzle.js';
import { MovimientosDeDocumentosDrizzle } from '../infraestructura/persistencia/movimientos-de-documentos.drizzle.js';
import { NotasDeBancosDrizzle } from '../infraestructura/persistencia/notas-de-bancos.drizzle.js';
import { RepositorioDeAjustesDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes.drizzle.js';
import { RepositorioDeCrucesDrizzle } from '../infraestructura/persistencia/repositorio-de-cruces.drizzle.js';
import { RepositorioDeDevolucionesDrizzle } from '../infraestructura/persistencia/repositorio-de-devoluciones.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { SaldosDeCobrosDrizzle } from '../infraestructura/persistencia/saldos-de-cobros.drizzle.js';

/** Las piezas reales para deshacer un cobro, desde la anulación de un recibo o de una venta. */
export function piezasParaDeshacerCobros() {
  return {
    anulaciones: new AnulacionDeCobrosDrizzle(),
    ajustes: new RepositorioDeAjustesDrizzle(),
    cruces: new RepositorioDeCrucesDrizzle(),
    lecturas: new ConsultasDeCobrosDrizzle(),
    documentos: new RepositorioDeDocumentosDrizzle(),
    movimientos: new MovimientosDeDocumentosDrizzle(),
    libro: new LibroDeVentasEnMediador(),
    retenciones: new RetencionesDelLibroEnMediador(),
    banco: new OrdenesDeDevolucionAlBancoEnMediador(),
    cuentasDeBancos: new NotasDeBancosDrizzle(),
    auditoria: dependenciasCompartidas().auditoria,
    saldos: new SaldosDeCobrosDrizzle(),
    devoluciones: new RepositorioDeDevolucionesDrizzle(),
  };
}
