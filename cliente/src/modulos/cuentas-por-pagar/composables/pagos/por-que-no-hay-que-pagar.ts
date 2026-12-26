/** Cuántos documentos se quedaron en cada paso anterior al pago. */
export interface DocumentosDetenidos {
  porCompletar: number;
  porAutorizar: number;
  sinContrasena: number;
}

export interface MotivoSinPagos {
  texto: string;
  /** Nulo si quien mira no tiene el permiso de ese paso. */
  enlace: { texto: string; destino: { name: string } } | null;
}

interface Paso {
  cantidad: keyof DocumentosDetenidos;
  describir: (n: number) => string;
  permiso: string;
  enlace: string;
  ruta: string;
  /** Qué hacer si quien mira no tiene el permiso del paso. */
  sinPermiso?: string;
}

const documentos = (n: number): string => (n === 1 ? '1 documento' : `${n} documentos`);

const PASOS: Paso[] = [
  {
    cantidad: 'porCompletar',
    describir: (n) => `Hay ${documentos(n)} por completar.`,
    permiso: 'cuentas-por-pagar.documentos.registrar',
    enlace: 'Ir a la Bandeja',
    ruta: 'cuentas-por-pagar.bandeja',
  },
  {
    cantidad: 'porAutorizar',
    describir: (n) => `Hay ${documentos(n)} por autorizar.`,
    permiso: 'cuentas-por-pagar.documentos.autorizar',
    enlace: 'Ir a Documentos',
    ruta: 'cuentas-por-pagar.documentos',
    sinPermiso: 'Pídale a quien autoriza las compras que entre con su usuario.',
  },
  {
    cantidad: 'sinContrasena',
    describir: (n) => `Hay ${documentos(n)} ${n === 1 ? 'autorizado' : 'autorizados'} sin contraseña.`,
    permiso: 'cuentas-por-pagar.contrasenas.crear',
    enlace: 'Crear contraseña',
    ruta: 'cuentas-por-pagar.contrasenas.nueva',
  },
];

/** Cuando ningún paso tiene documentos esperando: que no parezca que falta algo por hacer. */
export const NADA_DETENIDO =
  'No hay documentos por completar, por autorizar ni sin contraseña: nada está esperando pago.';

/** Solo con los conteos ya traídos: mientras cargan o si fallaron no se afirma que no hay nada. */
export const nadaEsperaPago = (conteo: { traido: boolean; motivos: readonly MotivoSinPagos[] }): boolean =>
  conteo.traido && conteo.motivos.length === 0;

function motivoDe(paso: Paso, cantidad: number, puede: boolean): MotivoSinPagos {
  const enlace = puede ? { texto: paso.enlace, destino: { name: paso.ruta } } : null;
  const queHacer = puede || !paso.sinPermiso ? '' : ` ${paso.sinPermiso}`;
  return { texto: `${paso.describir(cantidad)}${queHacer}`, enlace };
}

/** Por qué no aparece ningún proveedor: cada paso con documentos detenidos, con su enlace si se puede dar. */
export const motivosSinPagos = (
  detenidos: DocumentosDetenidos,
  puede: (permiso: string) => boolean,
): MotivoSinPagos[] =>
  PASOS.filter(({ cantidad }) => detenidos[cantidad] > 0).map((paso) =>
    motivoDe(paso, detenidos[paso.cantidad], puede(paso.permiso)),
  );
