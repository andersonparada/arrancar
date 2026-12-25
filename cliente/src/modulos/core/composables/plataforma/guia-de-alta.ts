import type { EstadoDeAlta, RequeridaDeAlta } from '../../servicios/plataforma.api';
import { configuracionesPorRevisar, type ConfiguracionPorRevisar } from './configuraciones-por-revisar';

const porNombre = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' });

export interface EmpresaDeLaGuia {
  empresaId: string;
  nombre: string;
  pendientes: RequeridaDeAlta[];
  listas: number;
}

export interface VistaDeLaGuia {
  /** Nombres de los módulos contratados, por orden alfabético. */
  modulos: string[];
  /** Configuraciones con valor de fábrica que conviene decidir al dar de alta. */
  revisiones: ConfiguracionPorRevisar[];
  empresas: EmpresaDeLaGuia[];
  /** La cuenta no tiene ninguna empresa activa: cuenta como un pendiente. */
  sinEmpresas: boolean;
  /** Estados de la instalación que faltan (p. ej. cifras de ley); solo estos cuentan como pendientes. */
  instalacionPendiente: string[];
  instalacionLista: string[];
  /** Datos de la instalación que solo se muestran (monedas): sin ícono de pendiente ni de listo. */
  instalacionInformativa: string[];
  /** Contacto de soporte que verá el cliente: informativo, nunca un pendiente. */
  contacto: string;
  /** Pendientes de las empresas y de la instalación. */
  totalPendientes: number;
}

function textoDelContacto({ propio, general }: EstadoDeAlta['contacto']): string {
  if (propio) return 'La cuenta tiene su propio contacto de soporte.';
  if (general) return 'La cuenta usa el contacto general de la instalación.';
  return 'No hay contacto de soporte: el cliente verá «Comuníquese con quien le vendió el servicio».';
}

function empresasDeLaGuia(estado: EstadoDeAlta, nombres: { id: string; nombre: string }[]): EmpresaDeLaGuia[] {
  const nombreDe = new Map(nombres.map((empresa) => [empresa.id, empresa.nombre]));
  return estado.empresas
    .map((empresa) => ({
      empresaId: empresa.empresaId,
      nombre: nombreDe.get(empresa.empresaId) ?? 'Empresa de la cuenta',
      pendientes: empresa.requeridas.filter((requerida) => !requerida.definida),
      listas: empresa.requeridas.filter((requerida) => requerida.definida).length,
    }))
    .sort((a, b) => b.pendientes.length - a.pendientes.length || porNombre(a.nombre, b.nombre));
}

/**
 * Arma lo que muestra la guía de alta. El servidor solo manda ids de empresa: los nombres salen de las empresas que la
 * sesión de soporte ya conoce. Primero van las empresas con más pendientes, así lo urgente se ve sin desplazarse.
 */
export function armarGuiaDeAlta(estado: EstadoDeAlta, nombres: { id: string; nombre: string }[]): VistaDeLaGuia {
  const empresas = empresasDeLaGuia(estado, nombres);
  const pasos = estado.instalacion.filter((paso) => paso.tipo === 'pendiente');
  const instalacionPendiente = pasos.filter((paso) => !paso.lista).map((paso) => paso.descripcion);
  return {
    modulos: estado.modulos
      .filter((modulo) => modulo.activo)
      .map((modulo) => modulo.nombre)
      .sort(porNombre),
    revisiones: configuracionesPorRevisar(new Set(estado.modulos.filter((m) => m.activo).map((m) => m.clave))),
    empresas,
    sinEmpresas: !empresas.length,
    instalacionPendiente,
    instalacionLista: pasos.filter((paso) => paso.lista).map((paso) => paso.descripcion),
    instalacionInformativa: estado.instalacion.filter((paso) => paso.tipo === 'informativo').map((p) => p.descripcion),
    contacto: textoDelContacto(estado.contacto),
    totalPendientes:
      empresas.reduce((suma, empresa) => suma + empresa.pendientes.length, 0) +
      instalacionPendiente.length +
      (empresas.length ? 0 : 1),
  };
}

/** El mensaje de un fallo al pedir la guía; el servidor responde 404 si la guía está apagada o la cuenta no existe. */
export function mensajeDeFalloDeLaGuia(estado: number | undefined): string {
  if (estado === 404) return 'La guía de alta no está disponible para esta cuenta. Revise que la cuenta exista.';
  if (estado === 403) return 'Solo soporte puede ver la guía de alta.';
  return 'No se pudo cargar la guía de alta. Intente de nuevo.';
}
