import type { EntradaDeBitacoraDto } from '../dto/entrada-de-bitacora.dto.js';
import type { Bitacora } from '../puertos/bitacora.js';

const ENTRADAS_A_MOSTRAR = 200;

/** Los filtros de la pantalla, para que las escrituras no tapen las entradas a empresas. */
export const TIPOS_DE_ENTRADA = {
  entradas: ['entrada_empresa'],
  escrituras: ['escritura', 'escritura_resultado'],
  rechazos: ['escritura_rechazada'],
} as const;

export type TipoDeEntrada = keyof typeof TIPOS_DE_ENTRADA;

export class ListarBitacoraReciente {
  constructor(private readonly dependencias: { bitacora: Bitacora }) {}

  ejecutar(tipo?: TipoDeEntrada): Promise<EntradaDeBitacoraDto[]> {
    return this.dependencias.bitacora.recientes(ENTRADAS_A_MOSTRAR, tipo && TIPOS_DE_ENTRADA[tipo]);
  }
}
