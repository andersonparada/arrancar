import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Una contraseña lleva documentos de una sola moneda (PU-12): con facturas en dos monedas, dos contraseñas. */
export class MonedaDistintaEnLaContrasena extends ReglaDeNegocioInfringida {
  readonly codigo = 'moneda_distinta_en_la_contrasena';

  constructor(etiqueta: string, monedas: { delDocumento: string; deLaContrasena: string }) {
    super(
      `El documento ${etiqueta} es en ${monedas.delDocumento} y la contraseña en ${monedas.deLaContrasena}: una contraseña lleva documentos de una sola moneda.`,
      { campo: 'documentos', monedaDelDocumento: monedas.delDocumento, monedaDeLaContrasena: monedas.deLaContrasena },
    );
  }
}

/** Una nota rebaja solo cargos de su misma moneda (PU-13). */
export class MonedaDistintaEnLaAplicacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'moneda_distinta_en_la_aplicacion';

  constructor(monedaDeLaNota: string, monedaDelCargo: string) {
    super(
      `La nota es en ${monedaDeLaNota} y el cargo en ${monedaDelCargo}: una nota solo rebaja cargos de su misma moneda.`,
      { monedaDeLaNota, monedaDelCargo },
    );
  }
}

/** Un reintegro en moneda extranjera necesita una cuenta de esa moneda; Bancos todavía no las distingue. */
export class ReintegroEnMonedaExtranjeraSinCuenta extends ReglaDeNegocioInfringida {
  readonly codigo = 'reintegro_en_moneda_extranjera_sin_cuenta';

  constructor(moneda: string) {
    super(
      `La nota está en ${moneda}: el reintegro se deposita en una cuenta de esa moneda y por ahora Bancos solo ofrece cuentas en quetzales.`,
      { moneda },
    );
  }
}

/** Un ajuste en moneda extranjera necesita que Contabilidad reciba su equivalente en quetzales (MM-C3). */
export class AjusteEnMonedaExtranjeraNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajuste_en_moneda_extranjera_no_disponible';

  constructor(moneda: string) {
    super(
      `La nota está en ${moneda}: por ahora el ajuste del saldo solo se hace en notas en quetzales, porque la contabilización de ajustes aún no recibe la moneda.`,
      { moneda },
    );
  }
}

/** Un reintegro devuelve notas de una sola moneda (PU-12 y PU-13). */
export class MonedasMezcladasEnElReintegro extends DatoInvalido {
  readonly codigo = 'monedas_mezcladas_en_el_reintegro';

  constructor() {
    super('Un reintegro lleva notas de una sola moneda.', { campo: 'notas' });
  }
}
