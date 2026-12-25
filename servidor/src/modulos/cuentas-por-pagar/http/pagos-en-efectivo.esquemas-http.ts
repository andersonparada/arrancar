import { z } from 'zod';
import { textoOpcional } from './texto-opcional.js';
import { MAXIMO_DE_DOCUMENTOS_EN_PAGO } from '../dominio/registro-de-pago.js';
import { MAXIMO_DE_PAGOS_EN_REPARTO } from '../dominio/reparto-de-efectivo.js';

const DINERO = /^\d{1,12}(\.\d{1,2})?$/;

const monto = z.string().trim().regex(DINERO, 'Escriba el monto con hasta dos decimales.');
const lineas = z.array(z.object({ cargoId: z.uuid({ error: 'Escoja el documento.' }), monto })).min(1);

/** Un pago del reparto: lo que se le entrega a un proveedor. Las reglas de montos, fecha y diferencias son del dominio. */
const pagoEnEfectivo = z.object({
  proveedorId: z.uuid({ error: 'Escoja el proveedor.' }),
  fecha: z.iso.date({ error: 'Escriba la fecha como AAAA-MM-DD.' }).optional(),
  recibidoPor: textoOpcional(150, 'El nombre de quien recibe admite hasta 150 caracteres.'),
  referencia: textoOpcional(100, 'La referencia admite hasta 100 caracteres.'),
  observaciones: textoOpcional(500, 'Las observaciones admiten hasta 500 caracteres.'),
  motivoSinBancarizar: textoOpcional(300, 'El motivo admite hasta 300 caracteres.'),
  aplicaciones: lineas.max(MAXIMO_DE_DOCUMENTOS_EN_PAGO + 1),
  diferencias: lineas.max(MAXIMO_DE_DOCUMENTOS_EN_PAGO + 1).optional(),
});

/** Repartir el efectivo de un retiro: de 1 a 20 pagos, uno por proveedor (el dominio revisa el límite y lo responde por campo). */
export const esquemaPagosEnEfectivo = z.object({
  pagos: z.array(pagoEnEfectivo).max(MAXIMO_DE_PAGOS_EN_REPARTO + 1),
});

/** PostgreSQL no guarda el carácter nulo ni medio carácter suelto: se rechaza por campo y no con un fallo. */
const textoGuardable = (maximo: number, aviso: string) =>
  textoOpcional(maximo, aviso).refine(
    (texto) => !(texto ?? '').includes('\u0000') && !/\p{Surrogate}/u.test(texto ?? ''),
    'Quite los caracteres no válidos.',
  );

/** Pagar a un proveedor con el dinero guardado de las ventas: sin diferencias de centavos y con clave obligatoria. */
export const esquemaPagoConLoGuardado = z.strictObject({
  proveedorId: pagoEnEfectivo.shape.proveedorId,
  fecha: pagoEnEfectivo.shape.fecha,
  recibidoPor: textoGuardable(150, 'El nombre de quien recibe admite hasta 150 caracteres.'),
  referencia: textoGuardable(100, 'La referencia admite hasta 100 caracteres.'),
  observaciones: textoGuardable(500, 'Las observaciones admiten hasta 500 caracteres.'),
  motivo: textoGuardable(300, 'El motivo admite hasta 300 caracteres.'),
  motivoSinBancarizar: textoGuardable(300, 'El motivo admite hasta 300 caracteres.'),
  aplicaciones: pagoEnEfectivo.shape.aplicaciones,
  claveDeIdempotencia: z.uuid({ error: 'Falta la clave del envío.' }),
});

export const esquemaParamsDeRetiroConPagos = z.object({ id: z.uuid() });

export type PagoConLoGuardadoSolicitado = z.infer<typeof esquemaPagoConLoGuardado>;
export type PagosEnEfectivoSolicitados = z.infer<typeof esquemaPagosEnEfectivo>;
export type ParamsDeRetiroConPagos = z.infer<typeof esquemaParamsDeRetiroConPagos>;
