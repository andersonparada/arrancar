import { z } from 'zod';
import {
  enteroOpcional,
  fechaOpcional,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar o cambiar un asueto de la empresa; las reglas de negocio las revisa el dominio. */
export const esquemaAsuetoDeEmpresa = z.object({
  localidadId: idOpcional(),
  nombre: textoObligatorio(80),
  repeticion: opcionObligatoria(['anual', 'unica']),
  mes: enteroOpcional(),
  dia: enteroOpcional(),
  fecha: fechaOpcional(),
  medioDia: z.boolean().default(false),
  activo: z.boolean().default(true),
});

export const esquemaParamsAsuetoDeEmpresa = z.object({ asuetoDeEmpresaId: z.uuid() });

export type AsuetoDeEmpresaSolicitado = z.infer<typeof esquemaAsuetoDeEmpresa>;
export type ParamsAsuetoDeEmpresa = z.infer<typeof esquemaParamsAsuetoDeEmpresa>;
