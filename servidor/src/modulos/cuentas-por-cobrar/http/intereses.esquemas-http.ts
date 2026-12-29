import { z } from 'zod';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { USOS_DEL_CLIENTE } from '../dominio/intereses/pacto.js';

const motivo = z.string().trim().min(5).max(300);
const monto = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/);
const uuid = z.uuid();

export const esquemaEncendido = z.object({ motivo, versionDelAviso: z.string().max(20) });
export const esquemaConMotivo = z.object({ motivo });
export const esquemaParamsConId = z.object({ id: uuid });
export const esquemaParamsDeClienteConInteres = z.object({ clienteId: uuid });
export const esquemaParamsDeRecibo = z.object({ cobroId: uuid });
export const esquemaConsultaDePactos = z.object({ clienteId: uuid.optional() });
export const esquemaCorte = z.object({ hasta: z.iso.date().optional() });

export const esquemaPacto = z.object({
  clienteId: uuid,
  tasaAnual: z.number().positive().max(999).multipleOf(0.01),
  desde: z.iso.date(),
  usoDelCliente: z.enum(USOS_DEL_CLIENTE),
  justificacionDelUso: z.string().trim().min(5).max(300),
  motivoDeLaTasa: motivo.nullable().default(null),
  archivoId: uuid,
  entregoCopia: z.boolean(),
});

export const esquemaDocumentacion = z.object({
  clienteId: uuid,
  documentoId: uuid,
  lineas: z
    .array(z.object({ cargoId: uuid, importe: monto }))
    .min(1)
    .max(100),
});

export const esquemaCondonacion = z.object({ clienteId: uuid, cargoId: uuid, importe: monto, motivo });

export const documentacionDe = ({ lineas, ...resto }: z.infer<typeof esquemaDocumentacion>) => ({
  ...resto,
  lineas: lineas.map(({ cargoId, importe }) => ({ cargoId, centavos: aCentavos(importe) })),
});

export const condonacionDe = ({ importe, ...resto }: z.infer<typeof esquemaCondonacion>) => ({
  ...resto,
  centavos: aCentavos(importe),
});
