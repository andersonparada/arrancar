import type { CamadaSinCerrar, CriaEnElHato, HembraConEventos } from '../dto/pendientes-de-reproduccion.dto.js';

/** Lectura masiva (sin una consulta por hembra) de lo reproductivo de las hembras en el hato. */
export interface ConsultasDePendientesDeReproduccion {
  /** Las hembras que siguen en el hato y que el operador ve, con sus servicios, diagnósticos, partos y lactancias. */
  hembrasEnElHato(): Promise<HembraConEventos[]>;
  /** Las crías (categoría de cría de su especie) en el hato con fecha de nacimiento, de las fincas que el operador ve. */
  criasEnElHato(): Promise<CriaEnElHato[]>;
  /** Los partos vigentes de cerdas (en el hato o ya fuera), para saber cuáles camadas faltan de destetar. */
  partosDeCamada(): Promise<CamadaSinCerrar[]>;
}
