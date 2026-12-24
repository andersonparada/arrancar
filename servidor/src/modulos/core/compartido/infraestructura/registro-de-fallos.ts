export type Tarea = () => Promise<void>;

/** Una tarea pendiente y cómo nombrarla en el registro si falla (nunca contenido, solo una ruta relativa o similar). */
export interface TareaPendiente {
  ejecutar: Tarea;
  descripcion: string;
}

/** Cómo se informa que una tarea de la transacción falló; recibe el momento, la descripción y el error. */
export type RegistroDeFallos = (momento: 'al_confirmar' | 'al_deshacer', descripcion: string, error: unknown) => void;

export const registroPorOmision: RegistroDeFallos = (momento, descripcion, error) => {
  const detalle = error instanceof Error ? error.message : String(error);
  process.stderr.write(
    `${JSON.stringify({ nivel: 'error', msg: 'Falló una tarea de la transacción', momento, descripcion, detalle })}\n`,
  );
};
