import type { PactoSolicitado, UsoDelCliente } from '../../servicios/tipos-de-intereses';

export interface PactoEnEdicion {
  tasaAnual: number | null;
  desde: string;
  usoDelCliente: UsoDelCliente;
  justificacionDelUso: string;
  motivoDeLaTasa: string | null;
  archivoId: string;
  entregoCopia: boolean;
}

export const pactoEnBlanco = (tasaPropuesta: number | null = null): PactoEnEdicion => ({
  tasaAnual: tasaPropuesta,
  desde: '',
  usoDelCliente: 'reventa',
  justificacionDelUso: '',
  motivoDeLaTasa: null,
  archivoId: '',
  entregoCopia: false,
});

export const solicitudDelPacto = (clienteId: string, edicion: PactoEnEdicion): PactoSolicitado => ({
  ...edicion,
  clienteId,
  tasaAnual: edicion.tasaAnual ?? 0,
  motivoDeLaTasa: edicion.motivoDeLaTasa?.trim() || null,
});
