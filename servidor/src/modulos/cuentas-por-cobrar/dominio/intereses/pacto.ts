/** El pacto escrito de interés por mora con un cliente: sin él no se calcula nada. */
import { esFichaSinNombre } from '../ficha-sin-nombre.js';
import { ClienteEsTrabajador, PactoInvalido } from './errores-de-intereses.js';

export const USOS_DEL_CLIENTE = ['reventa', 'produccion'] as const;
/** Para qué compra el cliente. El consumidor final queda fuera de esta versión (pide los controles de la DIACO). */
export type UsoDelCliente = (typeof USOS_DEL_CLIENTE)[number];

export interface PactoNuevo {
  clienteId: string;
  tasaAnual: number;
  /** La fecha del documento firmado: solo las ventas de ese día en adelante generan interés. */
  desde: string;
  usoDelCliente: UsoDelCliente;
  justificacionDelUso: string;
  motivoDeLaTasa: string | null;
  archivoId: string;
  entregoCopia: boolean;
}

export interface Pacto {
  id: string;
  clienteId: string;
  tasaAnual: number;
  diasDeGracia: number;
  desde: string;
  /** Desde ese día las ventas nuevas ya no lo llevan; `null` mientras sigue en pie. */
  hasta: string | null;
}

export interface ClienteDelPacto {
  nombre: string;
  esTrabajador: boolean;
}

/**
 * @throws ClienteEsTrabajador a un trabajador nunca se le cobra interés.
 * @throws PactoInvalido si el cliente no está identificado, la fecha es futura o no se entregó la copia.
 */
export function validarPacto(
  pacto: PactoNuevo,
  { cliente, hoy, anterior }: { cliente: ClienteDelPacto; hoy: string; anterior: Pacto | null },
): void {
  if (cliente.esTrabajador) throw new ClienteEsTrabajador('A un trabajador de la empresa no se le cobra interés.');
  if (esFichaSinNombre(cliente.nombre)) throw new PactoInvalido('El pacto necesita un cliente identificado.');
  if (pacto.tasaAnual <= 0) throw new PactoInvalido('La tasa debe ser mayor que cero.');
  if (pacto.desde > hoy) throw new PactoInvalido('El pacto no puede empezar en una fecha futura.');
  if (!pacto.entregoCopia) throw new PactoInvalido('Entregue al cliente una copia firmada del pacto y márquelo.');
  if (anterior && pacto.desde < anterior.desde) {
    throw new PactoInvalido(`Ya hay un pacto desde el ${anterior.desde}: el nuevo no puede empezar antes.`);
  }
}

/** El pacto que rige una venta hecha el día `fecha`: el último que había empezado y seguía en pie ese día. */
export function pactoQueRige(pactos: readonly Pacto[], fecha: string): Pacto | null {
  const vigentes = pactos.filter((p) => p.desde <= fecha && (p.hasta === null || fecha < p.hasta));
  return vigentes.sort((a, b) => b.desde.localeCompare(a.desde))[0] ?? null;
}
