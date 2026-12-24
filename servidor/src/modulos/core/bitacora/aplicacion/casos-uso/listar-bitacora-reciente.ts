import type { EntradaDeBitacoraDto } from '../dto/entrada-de-bitacora.dto.js';
import type { Bitacora, FiltroDeAcciones } from '../puertos/bitacora.js';

const ENTRADAS_A_MOSTRAR = 200;

const ENTRADAS = ['entrada_empresa'];
const ESCRITURAS = ['escritura', 'escritura_resultado'];
const RECHAZOS = ['escritura_rechazada'];

/**
 * Los filtros de la pantalla, para que las escrituras no tapen lo demás. «Otras» es todo lo que no cae en los tres
 * primeros: las acciones propias de cada área (el servidor de correo, las cifras de ley, las consultas entre cuentas).
 */
export const TIPOS_DE_ENTRADA = {
  entradas: { acciones: ENTRADAS },
  escrituras: { acciones: ESCRITURAS },
  /** También lo que negó el caso de uso, que queda como intento y resultado 403. */
  rechazos: { acciones: RECHAZOS, resultadosConEstado: 403 },
  otras: { acciones: [...ENTRADAS, ...ESCRITURAS, ...RECHAZOS], excluir: true },
} as const satisfies Record<string, FiltroDeAcciones>;

export type TipoDeEntrada = keyof typeof TIPOS_DE_ENTRADA;

export class ListarBitacoraReciente {
  constructor(private readonly dependencias: { bitacora: Bitacora }) {}

  ejecutar(tipo?: TipoDeEntrada): Promise<EntradaDeBitacoraDto[]> {
    return this.dependencias.bitacora.recientes(ENTRADAS_A_MOSTRAR, tipo && TIPOS_DE_ENTRADA[tipo]);
  }
}
