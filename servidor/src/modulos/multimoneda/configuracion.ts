import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** Los ajustes de Multimoneda; las cifras de la carga de tipos de cambio (7 días, 3 %, horario) son constantes del dominio. */
export const configuracionDeMultimoneda: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'multimoneda.diferencial.metodo',
    descripcion:
      'Cómo se calcula el diferencial cambiario de un pago: acumulativo (contra la base de la deuda) o por reversión (contra el tipo del último cierre).',
    esquema: z.enum(['acumulativo', 'reversion']),
    predeterminado: 'acumulativo',
    niveles: ['instalacion', 'empresa'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'multimoneda.saldos_iniciales.avisar_corte_a_mitad_de_mes',
    descripcion:
      'En el saldo inicial de una cuenta o documento en moneda extranjera, avisa (sin bloquear) si el corte no es fin de mes: los libros anteriores probablemente están a otro tipo y la diferencia la registra el contador en la apertura (U-9).',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['instalacion', 'empresa'],
    publica: false,
  }),
];
