import type { PrecioVigente } from './reglas-de-precio.js';

export const FINCA_SIN_ASIGNAR = 'una finca que usted no tiene asignada';

/** El precio para leer: al menos dos decimales. */
export const enQuetzales = (precio: string): string => {
  const [entero, decimales = ''] = precio.split('.');
  return `Q${entero}.${decimales.replace(/0+$/, '').padEnd(2, '0')}`;
};

export const fechaLegible = (fecha: string): string => fecha.split('-').reverse().join('/');

const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/**
 * Cómo se le cuenta un precio a quien pregunta: de una finca que no tiene asignada no salen ni el nombre ni el precio, y
 * los montos solo salen con permiso de verlos.
 */
export class RelatoDePrecios {
  constructor(
    private readonly fincas: ReadonlyMap<string, string>,
    private readonly verPrecios: boolean,
  ) {}

  ve(localidadId: string | null): boolean {
    return localidadId === null || this.fincas.has(localidadId);
  }

  /** «Sur», «el precio general» o la finca que no ve. */
  quien(localidadId: string | null): string {
    if (localidadId === null) return 'el precio general';
    return this.fincas.get(localidadId) ?? FINCA_SIN_ASIGNAR;
  }

  sujeto(localidadId: string | null): string {
    return conMayuscula(this.quien(localidadId));
  }

  monto({ localidadId, precio }: PrecioVigente): string | null {
    return this.verPrecios && this.ve(localidadId) ? enQuetzales(precio) : null;
  }

  /** «precio general desde el…» o «precio de Sur desde el…». */
  fuente({ localidadId, vigenteDesde }: PrecioVigente): string {
    const de = localidadId === null ? 'general' : `de ${this.quien(localidadId)}`;
    return `precio ${de} desde el ${fechaLegible(vigenteDesde)}`;
  }

  /** Los datos del precio para quien los procese, con lo que no puede ver en `null`. */
  detalle(precio: PrecioVigente) {
    const { localidadId, vigenteDesde } = precio;
    const visible = this.ve(localidadId);
    return {
      general: localidadId === null,
      localidadId: visible ? localidadId : null,
      finca: visible && localidadId !== null ? this.quien(localidadId) : null,
      precio: this.verPrecios && visible ? precio.precio : null,
      desde: vigenteDesde,
    };
  }
}
