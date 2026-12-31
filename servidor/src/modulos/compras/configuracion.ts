import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const tolerancia = (nombre: string, descripcion: string, predeterminado: number): DefinicionConfiguracion =>
  definirConfiguracion({
    clave: `compras.cotejo.${nombre}`,
    descripcion,
    esquema: z.number().min(0).max(100_000),
    predeterminado,
    niveles: ['empresa'],
    publica: false,
    auditada: true,
  });

/** Cuánto puede apartarse la factura de lo pedido sin avisar (§8 del diseño). Rige lo menor entre % y monto. */
export const configuracionDeCompras: DefinicionConfiguracion[] = [
  tolerancia(
    'tolerancia_de_precio_porcentaje',
    'Cuánto más caro que lo pactado, en porcentaje, puede venir una línea sin avisar. La cambia Soporte.',
    2,
  ),
  tolerancia(
    'tolerancia_de_precio_por_linea',
    'Hasta cuántos quetzales de más por línea pasan sin avisar (rige lo menor con el porcentaje). La cambia Soporte.',
    100,
  ),
  tolerancia(
    'tolerancia_de_precio_por_orden',
    'Hasta cuántos quetzales de más en toda la orden pasan sin avisar. La cambia Soporte.',
    300,
  ),
  tolerancia(
    'tolerancia_de_cantidad',
    'Cuánto más de lo recibido, en porcentaje, puede cobrar la factura sin avisar. La cambia Soporte.',
    0,
  ),
];
