import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/cultivos-cierres.contratos.js';

export type DatosDeCierreDeCiclo = EventosDominio['cultivos.ciclo_cerrado'];
export type DatosDeCicloReabierto = EventosDominio['cultivos.ciclo_reabierto'];
export type DatosDePlantacionEnProduccion = EventosDominio['cultivos.plantacion_en_produccion'];
export type DatosDePlantacionRetirada = EventosDominio['cultivos.plantacion_retirada'];

/** Se cerró un ciclo (lo escuchará Contabilidad en CU-CT). */
export class CicloCerrado extends EventoDominio<DatosDeCierreDeCiclo> {
  readonly nombre = 'cultivos.ciclo_cerrado';
  override readonly version = 2;

  constructor(datos: DatosDeCierreDeCiclo) {
    super(datos);
  }
}

/** Se reabrió un ciclo: compensa a `CicloCerrado`. */
export class CicloReabierto extends EventoDominio<DatosDeCicloReabierto> {
  readonly nombre = 'cultivos.ciclo_reabierto';

  constructor(datos: DatosDeCicloReabierto) {
    super(datos);
  }
}

export type DatosDeAjusteDeRentaAlCerrar = EventosDominio['cultivos.renta_ajustada_al_cerrar'];

/** El cierre ajustó la renta en especie en porcentaje de un contrato. */
export class RentaAjustadaAlCerrar extends EventoDominio<DatosDeAjusteDeRentaAlCerrar> {
  readonly nombre = 'cultivos.renta_ajustada_al_cerrar';

  constructor(datos: DatosDeAjusteDeRentaAlCerrar) {
    super(datos);
  }
}

/** La reapertura revirtió un ajuste de renta: compensa a `RentaAjustadaAlCerrar`. */
export class AjusteDeRentaAnulado extends EventoDominio<DatosDeAjusteDeRentaAlCerrar> {
  readonly nombre = 'cultivos.ajuste_de_renta_anulado';

  constructor(datos: DatosDeAjusteDeRentaAlCerrar) {
    super(datos);
  }
}

/** Una plantación pasó a producción y su costo a Activos fijos. */
export class PlantacionEnProduccion extends EventoDominio<DatosDePlantacionEnProduccion> {
  readonly nombre = 'cultivos.plantacion_en_produccion';

  constructor(datos: DatosDePlantacionEnProduccion) {
    super(datos);
  }
}

/** Se deshizo el paso a producción: compensa a `PlantacionEnProduccion`. */
export class InicioDeProduccionAnulado extends EventoDominio<DatosDePlantacionEnProduccion> {
  readonly nombre = 'cultivos.inicio_de_produccion_anulado';

  constructor(datos: DatosDePlantacionEnProduccion) {
    super(datos);
  }
}

/** Se retiró una plantación. */
export class PlantacionRetirada extends EventoDominio<DatosDePlantacionRetirada> {
  readonly nombre = 'cultivos.plantacion_retirada';

  constructor(datos: DatosDePlantacionRetirada) {
    super(datos);
  }
}
