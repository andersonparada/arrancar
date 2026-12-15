import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Usuario } from '@/modulos/core/servicios/usuarios.api';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { DatosDeRetiro, FormaDeRetiro } from '../../servicios/pagos.tipos';

/** Lo que se escribe al abrir un retiro de efectivo. */
export interface EdicionDeRetiro {
  abierta: boolean;
  forma: FormaDeRetiro;
  medio: string;
  monto: string;
  fecha: string;
  custodioUsuarioId: string;
  referencia: string;
}

export const retiroCerrado = (): EdicionDeRetiro => ({
  abierta: false,
  forma: 'nota_de_debito',
  medio: '',
  monto: '',
  fecha: '',
  custodioUsuarioId: '',
  referencia: '',
});

/** El nombre completo de un usuario: así sale escrito en el cheque y en los recibos. */
export const nombreDelUsuario = (usuario: Pick<Usuario, 'nombres' | 'apellidos'>): string =>
  `${usuario.nombres} ${usuario.apellidos}`.trim();

/**
 * Los usuarios que pueden ser custodios: activos y con acceso a la empresa activa, por nombre. El custodio siempre es un
 * usuario de Arrancar: él es quien marca las entregas.
 */
export function opcionesDeCustodios(usuarios: readonly Usuario[], empresaId: string | null): OpcionBuscable<string>[] {
  return usuarios
    .filter(({ activo, empresas }) => activo && empresas.some((empresa) => empresa.empresaId === empresaId))
    .map((usuario) => ({ valor: usuario.id, texto: `${nombreDelUsuario(usuario)} (${usuario.usuario})` }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' }));
}

/** Lo que falta o está mal antes de enviar, por campo. */
export function problemasDelRetiro(edicion: EdicionDeRetiro, hoy: string): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!edicion.medio) {
    problemas.medio = edicion.forma === 'cheque' ? 'Elija la chequera.' : 'Elija la cuenta bancaria.';
  }
  const centavos = aCentavos(edicion.monto);
  if (centavos === null || centavos <= 0) problemas.monto = 'Escriba un monto mayor que cero, con hasta dos decimales.';
  if (!edicion.fecha) problemas.fecha = 'Escriba la fecha del retiro.';
  else if (edicion.fecha > hoy) problemas.fecha = 'La fecha del retiro no puede ser futura.';
  if (!edicion.custodioUsuarioId) problemas.custodioUsuarioId = 'Elija quién lleva y entrega el efectivo.';
  return problemas;
}

/** La solicitud: el nombre del custodio no se manda, el servidor usa el del usuario (también va en el cheque). */
export function datosDeRetiro(edicion: EdicionDeRetiro, clave: string): DatosDeRetiro {
  const base = {
    monto: edicion.monto.trim(),
    fecha: edicion.fecha,
    custodioUsuarioId: edicion.custodioUsuarioId,
    claveDeIdempotencia: clave,
  };
  if (edicion.forma === 'cheque') return { ...base, forma: 'cheque', chequeraId: edicion.medio };
  const referencia = edicion.referencia.trim();
  return { ...base, forma: 'nota_de_debito', cuentaBancariaId: edicion.medio, ...(referencia ? { referencia } : {}) };
}

/** Lo que se le cuenta al operador antes de confirmar el retiro. */
export function resumenDelRetiro(edicion: EdicionDeRetiro, datos: { custodio: string; medio: string }): string {
  const como = edicion.forma === 'cheque' ? `un cheque a nombre de ${datos.custodio}` : 'una nota de débito';
  return `Se retiran ${formatearMonto(edicion.monto.trim())} de ${datos.medio} con ${como}. ${datos.custodio} será quien entregue el efectivo y quien marque las entregas; después se reparte entre los recibos.`;
}
