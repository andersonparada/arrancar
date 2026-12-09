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
