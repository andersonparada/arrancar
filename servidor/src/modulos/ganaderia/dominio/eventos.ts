import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/ganaderia.contratos.js';

export type DatosDeAnimalesDadosDeAlta = EventosDominio['ganaderia.animales_dados_de_alta'];

/** Se dieron de alta animales (lo escuchará Contabilidad en GA-2). */
export class AnimalesDadosDeAlta extends EventoDominio<DatosDeAnimalesDadosDeAlta> {
  readonly nombre = 'ganaderia.animales_dados_de_alta';

  constructor(datos: DatosDeAnimalesDadosDeAlta) {
    super(datos);
  }
}

export type DatosDeAltaAnulada = EventosDominio['ganaderia.alta_anulada'];

/** Un alta dejó de valer (animal eliminado o dato del alta corregido): compensa a `animales_dados_de_alta`. */
export class AltaAnulada extends EventoDominio<DatosDeAltaAnulada> {
  readonly nombre = 'ganaderia.alta_anulada';

  constructor(datos: DatosDeAltaAnulada) {
    super(datos);
  }
}

export type DatosDeAnimalReclasificado = EventosDominio['ganaderia.animal_reclasificado'];

/** Un animal cambió de categoría o de propósito. */
export class AnimalReclasificado extends EventoDominio<DatosDeAnimalReclasificado> {
  readonly nombre = 'ganaderia.animal_reclasificado';

  constructor(datos: DatosDeAnimalReclasificado) {
    super(datos);
  }
}

export type DatosDePropiedadCambiada = EventosDominio['ganaderia.propiedad_cambiada'];

/** La propiedad de un animal cambió. */
export class PropiedadCambiada extends EventoDominio<DatosDePropiedadCambiada> {
  readonly nombre = 'ganaderia.propiedad_cambiada';

  constructor(datos: DatosDePropiedadCambiada) {
    super(datos);
  }
}

export type DatosDeAnimalesTrasladados = EventosDominio['ganaderia.animales_trasladados'];

/** Animales cambiaron de finca o de potrero (lo escuchará Contabilidad en GA-2). */
export class AnimalesTrasladados extends EventoDominio<DatosDeAnimalesTrasladados> {
  readonly nombre = 'ganaderia.animales_trasladados';

  constructor(datos: DatosDeAnimalesTrasladados) {
    super(datos);
  }
}
