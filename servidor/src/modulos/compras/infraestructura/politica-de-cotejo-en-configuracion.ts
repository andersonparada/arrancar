import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDeCotejo } from '../aplicacion/puertos/facturas.js';

/** Quetzales a centavos y por ciento a centésimas de punto: las dos son por cien. */
const porCien = (numero: number): bigint => BigInt(Math.round(numero * 100));

export class PoliticaDeCotejoEnConfiguracion implements PoliticaDeCotejo {
  async tolerancias({ cuentaId, empresaId }: Operador) {
    const leer = async (nombre: string) =>
      porCien(await configuracion.lector.obtener<number>(`compras.cotejo.${nombre}`, { cuentaId, empresaId }));
    return {
      porcentajeDePrecio: await leer('tolerancia_de_precio_porcentaje'),
      porLinea: await leer('tolerancia_de_precio_por_linea'),
      porOrden: await leer('tolerancia_de_precio_por_orden'),
      porcentajeDeCantidad: await leer('tolerancia_de_cantidad'),
    };
  }
}
