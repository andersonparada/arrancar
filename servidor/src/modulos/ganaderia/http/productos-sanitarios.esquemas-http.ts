import { z } from 'zod';
import {
  decimalOpcional,
  enteroObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import {
  MAXIMO_DE_DIAS_DE_RETIRO,
  TIPOS_DE_PRODUCTO_SANITARIO,
  UNIDADES_DE_DOSIS,
} from '../dominio/producto-sanitario.js';

const diasDeRetiro = () => enteroObligatorio().min(0).max(MAXIMO_DE_DIAS_DE_RETIRO);

/** Forma de lo que llega al registrar o cambiar un producto sanitario; las reglas de negocio las revisa el dominio. */
export const esquemaProductoSanitario = z
  .object({
    nombre: textoObligatorio(120),
    tipo: opcionObligatoria(TIPOS_DE_PRODUCTO_SANITARIO),
    principioActivo: textoOpcional(120),
    diasDeRetiroDeLeche: diasDeRetiro(),
    diasDeRetiroDeCarne: diasDeRetiro(),
    dosisSugerida: decimalOpcional(3),
    unidadDeDosis: opcionOpcional(UNIDADES_DE_DOSIS),
    articuloId: idOpcional(),
    activo: z.boolean().default(true),
  })
  .strict();

export const esquemaParamsProductoSanitario = z.object({ productoSanitarioId: z.uuid() });

export type ProductoSanitarioSolicitado = z.infer<typeof esquemaProductoSanitario>;
export type ParamsProductoSanitario = z.infer<typeof esquemaParamsProductoSanitario>;
