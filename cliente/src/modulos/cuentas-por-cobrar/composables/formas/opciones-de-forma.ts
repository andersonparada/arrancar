import type { Usuario } from '@/modulos/core/servicios/usuarios.api';
import type { CajaParaElegir } from '../../servicios/cajas-para-elegir.api';

/** Una casilla de una lista para marcar: su id, cómo se llama y un dato que ayuda a no confundirla. */
export interface ItemMarcable {
  id: string;
  texto: string;
  ayuda?: string;
  inactivo?: boolean;
}

const porTexto = (a: ItemMarcable, b: ItemMarcable) => a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' });

/** Las cajas por nombre; una caja inactiva solo aparece si la forma ya la tenía elegida. */
export function itemsDeCajas(cajas: readonly CajaParaElegir[], elegidas: readonly string[]): ItemMarcable[] {
  return cajas
    .filter((caja) => caja.activa !== false || elegidas.includes(caja.id))
    .map((caja) => ({ id: caja.id, texto: caja.nombre, inactivo: caja.activa === false }))
    .sort(porTexto);
}

/**
 * Los usuarios con acceso a la empresa activa, por nombre, con su nombre de usuario para no confundir homónimos. Uno
 * inactivo solo aparece si la forma ya lo tenía elegido.
 */
export function itemsDeUsuarios(
  usuarios: readonly Usuario[],
  empresaId: string | null,
  elegidos: readonly string[],
): ItemMarcable[] {
  return usuarios
    .filter((usuario) => usuario.empresas.some((empresa) => empresa.empresaId === empresaId))
    .filter((usuario) => usuario.activo || elegidos.includes(usuario.id))
    .map((usuario) => ({
      id: usuario.id,
      texto: `${usuario.nombres} ${usuario.apellidos}`.trim(),
      ayuda: usuario.usuario,
      inactivo: !usuario.activo,
    }))
    .sort(porTexto);
}
