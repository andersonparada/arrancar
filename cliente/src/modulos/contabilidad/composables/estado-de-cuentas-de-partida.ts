export type EstadoDeCuentas = 'cargando' | 'listas' | 'vacias' | 'fallo' | 'sin-permiso';

/** En qué quedó la carga de las cuentas: un fallo o un permiso faltante no es lo mismo que no tener cuentas. */
export function estadoDeCuentas(
  entrada: { puedeVer: boolean; cargando: boolean; fallo: boolean },
  cuantasOfrecidas: number,
): EstadoDeCuentas {
  if (!entrada.puedeVer) return 'sin-permiso';
  if (entrada.cargando) return 'cargando';
  if (entrada.fallo) return 'fallo';
  return cuantasOfrecidas > 0 ? 'listas' : 'vacias';
}

/** Lo que se le dice al usuario cuando todavía no puede escribir líneas, y cómo corregirlo. */
export function avisoDeCuentas(estado: EstadoDeCuentas, motivo = ''): { titulo: string; descripcion: string } {
  const avisos: Record<EstadoDeCuentas, { titulo: string; descripcion: string }> = {
    cargando: { titulo: 'Cargando las cuentas…', descripcion: '' },
    listas: { titulo: '', descripcion: '' },
    vacias: {
      titulo: 'No hay cuentas de detalle',
      descripcion: 'Cree cuentas de detalle en la nomenclatura para poder escribir partidas.',
    },
    fallo: {
      titulo: 'No se pudieron traer las cuentas',
      descripcion: `${motivo || 'Hubo un problema de conexión.'} Revise su conexión e intente de nuevo.`,
    },
    'sin-permiso': {
      titulo: 'Falta el permiso para ver las cuentas',
      descripcion:
        'Para escribir las líneas de una partida necesita el permiso «ver cuentas» de Contabilidad. Pídaselo a quien administra los accesos.',
    },
  };
  return avisos[estado];
}
