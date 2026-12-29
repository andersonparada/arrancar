import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/inventarios-por-facturar.contratos.js';

type DatosDeEntradaPorFacturar = EventosDominio['inventarios.entrada_por_facturar_registrada'];
type DatosDeDevolucionPorFacturar = EventosDominio['inventarios.devolucion_por_facturar'];
type DatosDeLiga = EventosDominio['inventarios.entrada_facturada'];
type DatosDeBaja = EventosDominio['inventarios.baja_por_facturar'];

/** Entró mercadería antes de su factura. Se publica en la transacción. */
export class EntradaPorFacturarRegistrada extends EventoDominio<DatosDeEntradaPorFacturar> {
  readonly nombre = 'inventarios.entrada_por_facturar_registrada';

  constructor(datos: DatosDeEntradaPorFacturar) {
    super(datos);
  }
}

/** Se devolvió mercadería que el proveedor todavía no facturó. */
export class DevolucionPorFacturarRegistrada extends EventoDominio<DatosDeDevolucionPorFacturar> {
  readonly nombre = 'inventarios.devolucion_por_facturar';

  constructor(datos: DatosDeDevolucionPorFacturar) {
    super(datos);
  }
}

export class EntradaFacturada extends EventoDominio<DatosDeLiga> {
  readonly nombre = 'inventarios.entrada_facturada';

  constructor(datos: DatosDeLiga) {
    super(datos);
  }
}

export class EntradaDesligada extends EventoDominio<DatosDeLiga> {
  readonly nombre = 'inventarios.entrada_desligada';

  constructor(datos: DatosDeLiga) {
    super(datos);
  }
}

export class BajaPorFacturarRegistrada extends EventoDominio<DatosDeBaja> {
  readonly nombre = 'inventarios.baja_por_facturar';

  constructor(datos: DatosDeBaja) {
    super(datos);
  }
}

export class BajaPorFacturarDeshecha extends EventoDominio<DatosDeBaja> {
  readonly nombre = 'inventarios.baja_por_facturar_deshecha';

  constructor(datos: DatosDeBaja) {
    super(datos);
  }
}
