import type { DatosDeClienteNuevo } from '../../servicios/alta-de-cliente.api';

export interface EdicionDeClienteNuevo {
  tipo: 'individual' | 'juridica';
  nombres: string;
  apellidos: string;
  razonSocial: string;
  nit: string;
}

/** Lo escrito en la búsqueda no se escribe dos veces: con números es el NIT; sin ellos, el nombre. */
export function clienteNuevoDesde(busqueda: string): EdicionDeClienteNuevo {
  const escrito = busqueda.trim();
  const esNit = /\d/.test(escrito);
  return {
    tipo: 'individual',
    nombres: esNit ? '' : escrito,
    apellidos: '',
    razonSocial: '',
    nit: esNit ? escrito : '',
  };
}

/** Los errores de lo escrito, antes de molestar al servidor. */
export function erroresDeClienteNuevo(edicion: EdicionDeClienteNuevo): Record<string, string> {
  if (edicion.tipo === 'individual') {
    return edicion.nombres.trim() ? {} : { nombres: 'Escriba los nombres de la persona.' };
  }
  return edicion.razonSocial.trim() ? {} : { razonSocial: 'Escriba la razón social de la empresa.' };
}

export function datosDeClienteNuevo(edicion: EdicionDeClienteNuevo): DatosDeClienteNuevo {
  const esPersona = edicion.tipo === 'individual';
  return {
    tipo: edicion.tipo,
    nombres: esPersona ? edicion.nombres.trim() : null,
    apellidos: esPersona ? edicion.apellidos.trim() || null : null,
    razonSocial: esPersona ? null : edicion.razonSocial.trim(),
    nit: edicion.nit.trim() || null,
  };
}

const normalizarNit = (nit: string): string => nit.replace(/[\s-]/g, '').toUpperCase();

/** De los parecidos que devuelve el servidor, el nombre del que ya tiene ese NIT; «CF» se repite sin problema. */
export function otroConEseNit(detalles: unknown, nit: string | null): string | null {
  const escrito = normalizarNit(nit ?? '');
  if (!escrito || escrito === 'CF') return null;
  const { duplicados = [] } = (detalles ?? {}) as { duplicados?: { nombreMostrar: string; nit: string | null }[] };
  return duplicados.find((otro) => otro.nit === escrito)?.nombreMostrar ?? null;
}
